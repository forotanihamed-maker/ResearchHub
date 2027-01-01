import type { Account, Project, Role, Org, Plan } from "../model";
import { admin } from "../model";
import { permit, requireRule } from "../rules";
import { statusSQL, writable } from "./subscription";
import { one, type DB } from "./db";
export type Organization = Org & { plan: Plan; requested: Plan | null };
export type Scope = { db: DB; user: Account; org: Organization };
export type Work = Scope & { p: Project; manage: boolean; client: boolean };
export async function scope(db: DB, user: Account, id: number, write = false): Promise<Scope> {
  // Take the organization lock before checking membership and before locking any project.
  if (write) await one(db, "SELECT id FROM ws_orgs WHERE id=$1 FOR UPDATE", [id]);
  const org = await one<Organization>(
    db,
    `SELECT o.*,m.role,${statusSQL} AS status,CASE WHEN o.support_until>now() THEN o.support_until END AS support_until FROM ws_orgs o JOIN ws_members m ON m.org_id=o.id
 WHERE o.id=$1 AND m.account_id=$2 AND m.active`,
    [id, user.id]
  );
  if (write) writable(org);
  return { db, user, org };
}
// Use an explicit projection so retired columns from existing installations stay private.
export const projectFields = `p.id,p.name,p.description,p.deadline::text AS deadline,p.stages,p.stage,
 p.approval,p.closed,p.share_progress AS share_feedback,p.share_stages,p.share_deadline,p.share_files,p.revision`;

export async function work(ctx: Scope, id: number, write = false): Promise<Work> {
  const { db, user, org } = ctx;
  const p = await one<Project>(
    db,
    `SELECT ${projectFields} FROM ws_projects p
 WHERE p.org_id=$1 AND p.id=$2 AND ($3 OR EXISTS (SELECT 1 FROM ws_team t
 WHERE t.org_id=p.org_id AND t.project_id=p.id AND t.account_id=$4)) ${write ? "FOR UPDATE" : ""}`,
    [org.id, id, admin(org.role), user.id]
  );
  const manage = admin(org.role);
  return { ...ctx, p, manage, client: org.role === "client" };
}
export function sameRevision(expected: unknown, actual: number) {
  requireRule(
    expected === actual,
    "اطلاعات تغییر کرده است. تازه‌سازی کنید و دوباره تلاش کنید.",
    409
  );
}
export function canManageMember(role: Role, target: Role) {
  permit(admin(role) && target !== "owner" && (role === "owner" || target !== "admin"));
}
