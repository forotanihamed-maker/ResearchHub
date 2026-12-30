import { configuration, contractInput, intakeInput } from "../intake";
import { bool, key, num, str } from "../input";
import {
  paymentNames,
  plans,
  type AdminDetails,
  type Command,
  type Configuration,
  type IntakeState,
  type ProvisionResult,
  type Terms,
} from "../model";
import { permit, requireRule } from "../rules";
import { digest, token } from "./account";
import { sameRevision } from "./access";
import { one, rows, type DB } from "./db";
import { checkSeats, handoffSQL, logEvent, statusSQL } from "./subscription";

export const provisionCommands = [
  "provision",
  "updateDraft",
  "issue",
  "revoke",
  "contract",
  "renew",
  "suspend",
  "resume",
  "configure",
  "note",
];

export async function details(db: DB, org: number): Promise<AdminDetails> {
  const item = await one<AdminDetails>(
    db,
    `SELECT o.id,o.name,o.industry,o.contact,o.color,o.logo,o.plan,o.capacity,o.contract AS terms,o.notes,o.revision,
 o.starts_at,o.ends_at,CASE WHEN o.support_until>now() THEN o.support_until END AS support_until,
 coalesce(a.name,h.owner_name) AS owner_name,coalesce(a.email,h.owner_email) AS owner_email,coalesce(h.owner_phone,'') AS owner_phone,
 h.expires_at,h.accepted_at,${handoffSQL} AS handoff,${statusSQL} AS status
 FROM ws_orgs o LEFT JOIN ws_provisions h ON h.org_id=o.id
 LEFT JOIN ws_members m ON m.org_id=o.id AND m.role='owner' LEFT JOIN ws_accounts a ON a.id=m.account_id WHERE o.id=$1`,
    [org]
  );
  const editable = item.handoff !== null && item.handoff !== "accepted";
  // After delivery, temporary permission allows adding definitions only.
  item.units = editable
    ? (
        await rows<{ name: string }>(db, "SELECT name FROM ws_units WHERE org_id=$1 ORDER BY id", [
          org,
        ])
      ).map((u) => u.name)
    : [];
  item.templates = editable
    ? await rows(db, "SELECT name,stages FROM ws_templates WHERE org_id=$1 ORDER BY id", [org])
    : [];
  item.events = await rows(
    db,
    `SELECT action,created_at,coalesce(nullif(details,''),requested,'') AS details FROM ws_operator_events WHERE org_id=$1 ORDER BY id DESC LIMIT 100`,
    [org]
  );
  return item;
}
async function addConfiguration(db: DB, org: number, config: Configuration) {
  if (config.units.length)
    await db.query("INSERT INTO ws_units(org_id,name) SELECT $1,unnest($2::text[])", [
      org,
      config.units,
    ]);
  if (config.templates.length)
    await db.query(
      `INSERT INTO ws_templates(org_id,name,stages)
 SELECT $1,name,stages FROM jsonb_to_recordset($2::jsonb) AS t(name text,stages jsonb)`,
      [org, JSON.stringify(config.templates)]
    );
}
const describe = (plan: keyof typeof plans, t: Terms, capacity: number | null) =>
  [
    plans[plan].name,
    (capacity ?? plans[plan].seats ?? "نامحدود") + " جایگاه",
    t.months + " ماه",
    t.price + " تومان",
    t.discount + "٪ تخفیف",
    paymentNames[t.payment],
  ].join(" · ");
async function setContract(db: DB, id: number, c: Command, draft: boolean, renew = false) {
  const { terms, plan, capacity } = contractInput(c);
  await checkSeats(db, id, plan, capacity);
  // A fixed date uses midnight in Tehran. A renewal preserves remaining time.
  await db.query(
    `WITH period AS (SELECT CASE
  WHEN $7::boolean THEN greatest(now(),ends_at)
  WHEN $5::date IS NOT NULL THEN ($5::date::timestamp AT TIME ZONE 'Asia/Tehran')
  WHEN $6::boolean THEN NULL::timestamptz
  ELSE now() END AS start_at
  FROM ws_orgs WHERE id=$1)
 UPDATE ws_orgs o SET plan=$2,capacity=$3,contract=$4::jsonb,requested=NULL,
 starts_at=CASE WHEN $7 AND o.ends_at>now() THEN o.starts_at ELSE period.start_at END,
 ends_at=period.start_at+make_interval(months=>$8::int) FROM period WHERE o.id=$1`,
    [
      id,
      plan,
      capacity,
      JSON.stringify(terms),
      renew ? null : terms.start,
      draft,
      renew,
      terms.months,
    ]
  );
  await logEvent(db, id, renew ? "renew" : "contract", describe(plan, terms, capacity));
}
async function issue(db: DB, id: number, revision: number): Promise<ProvisionResult> {
  const secret = token();
  const result = await one<{ expires_at: string }>(
    db,
    `UPDATE ws_provisions SET digest=$2,expires_at=clock_timestamp()+interval '72 hours',revoked_at=NULL
 WHERE org_id=$1 AND accepted_at IS NULL RETURNING expires_at`,
    [id, digest(secret)]
  );
  await logEvent(db, id, "issue");
  return { org: id, token: secret, revision, expires_at: result.expires_at };
}

async function saveDraft(db: DB, c: Command, existing?: number): Promise<ProvisionResult> {
  const d = intakeInput(c);
  const values = [d.name, d.industry, d.contact, d.color, d.logo, d.notes];
  let id = existing;
  if (id === undefined) {
    const requestId = str(c.requestId, 36, 36);
    requireRule(
      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i.test(requestId)
    );
    const created = await one<{ id: number }>(
      db,
      `INSERT INTO ws_orgs(name,industry,contact,color,logo,notes,days)
    VALUES($1,$2,$3,$4,$5,$6,ARRAY[0,1,2,3,4]) RETURNING id`,
      values
    );
    id = created.id;
    // A duplicate request fails the whole transaction without creating a second company.
    await db.query(
      "INSERT INTO ws_provisions(org_id,request_id,owner_name,owner_email,owner_phone) VALUES($1,$2,$3,$4,$5)",
      [id, requestId, d.owner_name, d.owner_email, d.owner_phone]
    );
    await logEvent(db, id, "create");
  } else {
    await db.query(
      "UPDATE ws_orgs SET name=$1,industry=$2,contact=$3,color=$4,logo=$5,notes=$6 WHERE id=$7",
      [...values, id]
    );
    await db.query(
      `UPDATE ws_provisions SET owner_name=$2,owner_email=$3,owner_phone=$4,digest=NULL,expires_at=NULL,revoked_at=NULL WHERE org_id=$1 AND accepted_at IS NULL`,
      [id, d.owner_name, d.owner_email, d.owner_phone]
    );
    // Only an unclaimed draft has no members or dependent projects.
    await db.query("DELETE FROM ws_templates WHERE org_id=$1", [id]);
    await db.query("DELETE FROM ws_units WHERE org_id=$1", [id]);
    await logEvent(db, id, "edit");
  }
  await setContract(db, id, d, true);
  await addConfiguration(db, id, d);
  const revision = existing === undefined ? 0 : num(c.revision, 0) + 1;
  return bool(c.issue) ? issue(db, id, revision) : { org: id, revision };
}

export async function provision(db: DB, c: Command): Promise<ProvisionResult> {
  if (c.action === "provision") return saveDraft(db, c);
  const id = num(c.org);
  const current = await one<{
    revision: number;
    handoff: IntakeState | null;
    granted: boolean;
    suspended: boolean;
    empty: boolean;
    active: boolean;
  }>(
    db,
    `
 SELECT o.revision,o.suspended,${handoffSQL} AS handoff,
 o.support_until>clock_timestamp() AS granted,(${statusSQL})='active' AS active,
 NOT EXISTS(SELECT 1 FROM ws_members WHERE org_id=o.id) AS empty
 FROM ws_orgs o LEFT JOIN ws_provisions h ON h.org_id=o.id WHERE o.id=$1 FOR UPDATE OF o`,
    [id]
  );
  sameRevision(c.revision, current.revision);
  const draft = current.handoff !== null && current.handoff !== "accepted" && current.empty;
  const revision = current.revision + 1;
  await db.query("UPDATE ws_orgs SET revision=$2 WHERE id=$1", [id, revision]);
  if (c.action === "updateDraft" || c.action === "issue" || c.action === "revoke") {
    permit(draft);
    if (c.action === "updateDraft") return saveDraft(db, c, id);
    if (c.action === "issue") return issue(db, id, revision);
    permit(current.handoff === "pending" || current.handoff === "expired");
    await db.query(
      "UPDATE ws_provisions SET digest=NULL,expires_at=NULL,revoked_at=now() WHERE org_id=$1",
      [id]
    );
    await logEvent(db, id, "revoke");
  } else {
    permit(!current.empty);
    const action = key(c.action, {
      suspend: 1,
      resume: 1,
      renew: 1,
      contract: 1,
      configure: 1,
      note: 1,
    });
    if (action === "renew" || action === "contract")
      await setContract(db, id, c, false, action === "renew");
    else if (action === "note") {
      await db.query("UPDATE ws_orgs SET notes=$2 WHERE id=$1", [id, str(c.notes, 1500, 0)]);
      await logEvent(db, id, action);
    } else if (action === "configure") {
      permit(current.granted && current.active);
      const config = configuration(c);
      requireRule(
        config.templates.length + config.units.length > 0,
        "یک واحد یا فرایند اضافه کنید."
      );
      await addConfiguration(db, id, config);
      await logEvent(db, id, action);
    } else {
      requireRule(current.suspended === (action === "resume"), "وضعیت شرکت تغییر کرده است.", 409);
      await db.query("UPDATE ws_orgs SET suspended=$2 WHERE id=$1", [id, action === "suspend"]);
      await logEvent(db, id, action);
    }
  }
  return { org: id, revision };
}
