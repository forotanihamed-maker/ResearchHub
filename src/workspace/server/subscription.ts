import { requireRule } from "../rules";
import type { DB } from "./db";
import { one } from "./db";
import { plans, type Plan, type SubscriptionState } from "../model";

// All consumers alias the organization as o. The database clock decides access.
export const statusSQL = `CASE WHEN o.suspended THEN 'suspended'
 WHEN o.starts_at>now() THEN 'scheduled'
 WHEN o.ends_at<=now() THEN 'expired' ELSE 'active' END`;
export const handoffSQL = `CASE WHEN h.org_id IS NULL THEN NULL WHEN h.accepted_at IS NOT NULL THEN 'accepted'
 WHEN h.revoked_at IS NOT NULL THEN 'revoked' WHEN h.expires_at<=now() THEN 'expired'
 WHEN h.digest IS NOT NULL THEN 'pending' ELSE 'draft' END`;
export function writable(org: { status?: SubscriptionState }) {
  requireRule(
    org.status === "active",
    "فضای کار فعلاً فقط خواندنی است. وضعیت اشتراک را بررسی کنید.",
    403
  );
}
export async function checkSeats(db: DB, id: number, plan: Plan, capacity: number | null) {
  const limit = capacity ?? plans[plan].seats;
  if (!limit) return;
  const { used } = await one<{ used: number }>(
    db,
    `SELECT
 (SELECT count(*) FROM ws_members WHERE org_id=$1 AND active AND role<>'client')::int+
 (SELECT count(*) FROM ws_invites WHERE org_id=$1 AND expires_at>now() AND role<>'client')::int AS used`,
    [id]
  );
  requireRule(used <= limit, "ظرفیت نمی‌تواند از تعداد اعضای فعال و دعوت‌های باز کمتر باشد.", 409);
}
export async function logEvent(db: DB, id: number, action: string, details = "") {
  await db.query("INSERT INTO ws_operator_events(org_id,action,details) VALUES ($1,$2,$3)", [
    id,
    action,
    details,
  ]);
}
