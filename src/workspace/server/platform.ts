import { createHmac, timingSafeEqual } from "node:crypto";
import { digest, token } from "./account";
import { requireRule, permit } from "../rules";
import { num, str, key } from "../input";
import { plans, type Command, type PlatformPage, type PlatformOrg } from "../model";
import { rows, one, type DB } from "./db";
import { details, provision, provisionCommands } from "./provision";
import { checkSeats, handoffSQL, statusSQL } from "./subscription";
import { sameRevision } from "./access";

function operatorKey() {
  const secret = process.env.WORKSPACE_OPERATOR_KEY;
  requireRule(
    secret && /^[0-9a-f]{64}$/.test(secret),
    "کلید مدیر سامانه در محیط سرور تنظیم نشده است.",
    503
  );
  return secret;
}
// Rotating the server secret also invalidates all browser sessions.
function fingerprint(session: string) {
  return createHmac("sha256", operatorKey()).update(session).digest("hex");
}
export async function operatorLogin(db: DB, input: unknown, previous: string) {
  const secret = operatorKey();
  requireRule(
    typeof input === "string" &&
      timingSafeEqual(Buffer.from(digest(input.trim())), Buffer.from(digest(secret))),
    "کلید ورود صحیح نیست.",
    401
  );
  const session = token();
  await db.query("DELETE FROM ws_operator_sessions WHERE digest=$1 OR expires_at<=now()", [
    fingerprint(previous),
  ]);
  await db.query("INSERT INTO ws_operator_sessions VALUES($1, now()+interval '2 hours')", [
    fingerprint(session),
  ]);
  return session;
}
export async function operatorLogout(db: DB, session: string) {
  await db.query("DELETE FROM ws_operator_sessions WHERE digest=$1", [fingerprint(session)]);
}
async function authorize(db: DB, session: string, lock = false) {
  requireRule(/^[a-f0-9]{64}$/.test(session), "ورود مدیر سامانه لازم است.", 401);
  const found = await rows(
    db,
    "SELECT 1 FROM ws_operator_sessions WHERE digest=$1 AND expires_at>now()" +
      (lock ? " FOR SHARE" : ""),
    [fingerprint(session)]
  );
  requireRule(found.length, "نشست مدیر سامانه منقضی شده است.", 401);
}

export async function platformOverview(
  db: DB,
  session: string,
  query: URLSearchParams
): Promise<PlatformPage> {
  await authorize(db, session);
  const page = num(Number(query.get("page") ?? 1), 1, 100000);
  const search = str(query.get("q") ?? "", 90, 0);
  const filter = key(query.get("filter") ?? "all", { all: 1, plans: 1, setup: 1, handoff: 1 });
  const summary = await one<PlatformPage["summary"]>(
    db,
    `SELECT count(*)::int AS total,
 count(*) FILTER (WHERE plan<>'free')::int AS upgraded,
 count(*) FILTER (WHERE requested IS NOT NULL)::int AS pending,
 count(*) FILTER (WHERE setup_status IN ('pending','active'))::int AS assistance FROM ws_orgs`,
    []
  );
  const list = await rows<PlatformOrg>(
    db,
    `SELECT o.id,o.name,o.industry,o.revision,o.plan,o.requested,
 o.setup_status,o.setup_contact,o.capacity,o.ends_at,${statusSQL} AS status,${handoffSQL} AS handoff,
 coalesce((o.contract->>'trial')::boolean,false) AS trial,
 coalesce((SELECT a.name FROM ws_members m JOIN ws_accounts a ON a.id=m.account_id WHERE m.org_id=o.id AND m.role='owner'),h.owner_name) AS owner_name,
 (SELECT count(*)::int FROM ws_members m WHERE m.org_id=o.id AND m.active AND m.role<>'client') AS seats
 FROM ws_orgs o LEFT JOIN ws_provisions h ON h.org_id=o.id WHERE (strpos(lower(o.name),lower($1))>0 OR o.id::text=$1)
 AND ($2='all' OR ($2='handoff' AND h.org_id IS NOT NULL AND h.accepted_at IS NULL) OR ($2='plans' AND o.requested IS NOT NULL) OR ($2='setup' AND o.setup_status IN ('pending','active')))
 ORDER BY o.id DESC LIMIT 21 OFFSET $3`,
    [search, filter, (page - 1) * 20]
  );
  return { summary, orgs: list.slice(0, 20), more: list.length > 20 };
}

export async function operatorDetails(db: DB, session: string, id: number) {
  await authorize(db, session);
  return details(db, num(id));
}
export async function operatorAction(db: DB, session: string, c: Command) {
  await authorize(db, session, true);
  if (provisionCommands.includes(String(c.action))) return provision(db, c);
  const org = num(c.org);
  const current = await one<Pick<PlatformOrg, "revision" | "requested" | "setup_status">>(
    db,
    "SELECT revision,requested,setup_status FROM ws_orgs WHERE id=$1 FOR UPDATE",
    [org]
  );
  sameRevision(c.revision, current.revision);
  const action = key(c.action, { approve: 1, decline: 1, start: 1, complete: 1 });
  if (action === "approve" || action === "decline") {
    const requested = key(c.plan, plans);
    permit(current.requested !== null && current.requested === requested);
    if (action === "approve") await checkSeats(db, org, requested, null);
    await db.query(
      "UPDATE ws_orgs SET plan=CASE WHEN $2 THEN requested ELSE plan END,capacity=CASE WHEN $2 THEN NULL ELSE capacity END,requested=NULL,revision=revision+1 WHERE id=$1",
      [org, action === "approve"]
    );
  } else {
    permit(current.setup_status === (action === "start" ? "pending" : "active"));
    await db.query("UPDATE ws_orgs SET setup_status=$2,revision=revision+1 WHERE id=$1", [
      org,
      action === "start" ? "active" : "done",
    ]);
  }
  await db.query("INSERT INTO ws_operator_events(org_id,action,requested) VALUES($1,$2,$3)", [
    org,
    action,
    current.requested,
  ]);
}
