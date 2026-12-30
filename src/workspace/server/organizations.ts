import { ownerInvitation } from "./owner";
import { statusSQL, writable, logEvent } from "./subscription";
import { sanitizeEmail } from "@/lib/validation";
import {
  type Account,
  type Command,
  type Result,
  type Member,
  type Role,
  admin,
  roles,
  plans,
  preset,
} from "../model";
import { bool, identity, key, num, stages, str } from "../input";
import { permit, requireRule, RuleError } from "../rules";
import { digest, token } from "./account";
import { canManageMember, sameRevision, scope, type Organization, type Scope } from "./access";
import { one, rows, type DB } from "./db";

async function bump(db: DB, id: number) {
  await db.query("UPDATE ws_orgs SET revision=revision+1 WHERE id=$1", [id]);
}
async function available(
  db: DB,
  org: Pick<Organization, "id" | "plan" | "capacity">,
  reserve: boolean
) {
  const limit = org.capacity ?? plans[org.plan].seats;
  if (!limit) return;
  const { used } = await one<{ used: number }>(
    db,
    `SELECT
 (SELECT count(*) FROM ws_members WHERE org_id=$1 AND active AND role<>'client')::int+
 (SELECT count(*) FROM ws_invites WHERE org_id=$1 AND expires_at>now() AND role<>'client' AND $2)::int AS used`,
    [org.id, reserve]
  );
  requireRule(used < limit, "ظرفیت اشتراک تکمیل شده است. دعوت‌های باز را بررسی کنید.", 409);
}
export async function createOrg(db: DB, user: Account, c: Command): Promise<Result> {
  const values = identity(c);
  const { id } = await one<{ id: number }>(
    db,
    `INSERT INTO ws_orgs(name,industry,contact,color,logo,days) VALUES($1,$2,$3,$4,$5,$6) RETURNING id`,
    [...values]
  );
  await db.query("INSERT INTO ws_members(org_id,account_id,role) VALUES($1,$2,'owner')", [
    id,
    user.id,
  ]);
  if (c.setup_contact) {
    await db.query("UPDATE ws_orgs SET setup_status='pending',setup_contact=$2 WHERE id=$1", [
      id,
      str(c.setup_contact, 160, 3),
    ]);
  }
  for (const industry of new Set(["عمومی" as const, values[1]])) {
    await db.query("INSERT INTO ws_templates(org_id,name,stages) VALUES($1,$2,$3)", [
      id,
      industry,
      JSON.stringify(preset(industry)),
    ]);
  }
  return { org: id };
}
export async function redeem(db: DB, user: Account, c: Command): Promise<Result> {
  const hash = digest(str(c.token, 64, 64));
  const where = "SELECT * FROM ws_invites WHERE digest=$1 AND email=$2 AND expires_at>now()";
  const params = [hash, user.email];
  const [hint] = await rows<{ org_id: number }>(db, where, params);
  requireRule(hint, "لینک منقضی شده یا متعلق به ایمیل دیگری است.", 404);
  const org = await one<Organization>(
    db,
    `SELECT id,plan,capacity,${statusSQL} AS status FROM ws_orgs o WHERE id=$1 FOR UPDATE`,
    [hint.org_id]
  );
  writable(org);
  const inv = await one<{ role: Role; unit_id: number | null }>(db, where + " FOR UPDATE", params);
  if (inv.role !== "client") await available(db, org, false);
  await db.query("INSERT INTO ws_members(org_id,account_id,role,unit_id) VALUES($1,$2,$3,$4)", [
    org.id,
    user.id,
    inv.role,
    inv.unit_id,
  ]);
  await db.query("DELETE FROM ws_invites WHERE digest=$1", [hash]);
  await bump(db, org.id);
  return { org: org.id };
}
export async function orgAction(ctx: Scope, c: Command): Promise<Result> {
  const { db, org } = ctx;
  const id = org.id;
  permit(admin(org.role));
  sameRevision(c.revision, org.revision);
  await bump(db, id);
  switch (c.action) {
    case "grantSupport": {
      permit(org.role === "owner");
      const allow = bool(c.allow);
      await db.query(
        "UPDATE ws_orgs SET support_until=CASE WHEN $2 THEN now()+interval '24 hours' END WHERE id=$1",
        [id, allow]
      );
      await logEvent(db, id, allow ? "allow" : "disallow");
      break;
    }
    case "identity":
      permit(org.role === "owner");
      await db.query(
        "UPDATE ws_orgs SET name=$1,industry=$2,contact=$3,color=$4,logo=$5,days=$6 WHERE id=$7",
        [...identity(c), id]
      );
      break;
    case "unit":
      if (c.id)
        await one(db, "UPDATE ws_units SET name=$3 WHERE org_id=$1 AND id=$2 RETURNING id", [
          id,
          num(c.id),
          str(c.name),
        ]);
      else await db.query("INSERT INTO ws_units(org_id,name) VALUES($1,$2)", [id, str(c.name)]);
      break;
    case "template": {
      const args = [id, str(c.name), JSON.stringify(stages(c.stages))];
      if (c.id)
        await one(
          db,
          "UPDATE ws_templates SET name=$2,stages=$3 WHERE org_id=$1 AND id=$4 RETURNING id",
          [...args, num(c.id)]
        );
      else await db.query("INSERT INTO ws_templates(org_id,name,stages) VALUES($1,$2,$3)", args);
      break;
    }
    case "invite":
    case "member": {
      const role = key(c.role, roles);
      canManageMember(org.role, role);
      const unit = c.unit_id === null || role === "client" ? null : num(c.unit_id);
      if (unit) await one(db, "SELECT id FROM ws_units WHERE org_id=$1 AND id=$2", [id, unit]);
      if (c.action === "invite") {
        const email = sanitizeEmail(c.email);
        requireRule(email, "ایمیل را بررسی کنید.");
        const existing = await rows(
          db,
          "SELECT 1 FROM ws_members m JOIN ws_accounts a ON a.id=m.account_id WHERE m.org_id=$1 AND a.email=$2",
          [id, email]
        );
        requireRule(
          !existing.length,
          "این حساب قبلاً عضو شده است. وضعیت آن را در فهرست اعضا بررسی کنید.",
          409
        );
        await db.query(
          "DELETE FROM ws_invites WHERE org_id=$1 AND email=$2 AND expires_at<=now()",
          [id, email]
        );
        if (role !== "client") await available(db, org, true);
        const secret = token();
        await db.query(
          "INSERT INTO ws_invites(org_id,email,role,unit_id,digest) VALUES($1,$2,$3,$4,$5)",
          [id, email, role, unit, digest(secret)]
        );
        return { token: secret };
      }
      const target = num(c.id),
        active = bool(c.active);
      const old = await one<Member>(
        db,
        "SELECT role,active FROM ws_members WHERE org_id=$1 AND account_id=$2",
        [id, target]
      );
      canManageMember(org.role, old.role);
      permit((old.role === "client") === (role === "client"));
      if (!old.active && active && role !== "client") await available(db, org, true);
      await db.query(
        "UPDATE ws_members SET role=$3,unit_id=$4,active=$5 WHERE org_id=$1 AND account_id=$2",
        [id, target, role, unit, active]
      );
      break;
    }
    case "revoke": {
      const inv = await one<{ role: Role }>(
        db,
        "SELECT role FROM ws_invites WHERE org_id=$1 AND id=$2",
        [id, num(c.id)]
      );
      canManageMember(org.role, inv.role);
      await db.query("DELETE FROM ws_invites WHERE org_id=$1 AND id=$2", [id, c.id]);
      break;
    }
    case "setup": {
      permit(org.role === "owner");
      requireRule(!org.setup_status, "درخواست راه‌اندازی قبلاً ثبت شده است.", 409);
      await db.query("UPDATE ws_orgs SET setup_status='pending',setup_contact=$2 WHERE id=$1", [
        id,
        str(c.contact, 160, 3),
      ]);
      break;
    }
    case "upgrade": {
      permit(org.role === "owner");
      const next = c.plan === null ? null : key(c.plan, plans);
      requireRule(!next || Object.keys(plans).indexOf(next) > Object.keys(plans).indexOf(org.plan));
      await db.query("UPDATE ws_orgs SET requested=$2 WHERE id=$1", [id, next]);
      break;
    }
    default:
      throw new RuleError("عملیات سازمان مشخص نیست.");
  }
  return {};
}
export async function organizationCommand(db: DB, user: Account, c: Command) {
  if (c.action === "ownerOffer" || c.action === "acceptOwner") return ownerInvitation(db, user, c);
  if (c.action === "createOrg") return createOrg(db, user, c);
  if (c.action === "redeem") return redeem(db, user, c);
  return orgAction(await scope(db, user, num(c.org), true), c);
}
