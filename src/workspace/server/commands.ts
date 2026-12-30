import type { Account, Command, Result } from "../model";
import { num } from "../input";
import { requireRule } from "../rules";
import { work, scope, sameRevision } from "./access";
import { organizationCommand } from "./organizations";
import { collaborate } from "./collaboration";
import { createProject, updateProject } from "./projects";
import type { DB } from "./db";
export async function command(db: DB, user: Account, c: Command): Promise<Result> {
  if (c.action !== "createProject" && c.project === undefined)
    return organizationCommand(db, user, c);
  const ctx = await scope(db, user, num(c.org), true);
  if (c.action === "createProject") {
    sameRevision(c.revision, ctx.org.revision);
    await db.query("UPDATE ws_orgs SET revision=revision+1 WHERE id=$1", [ctx.org.id]);
    return createProject(ctx, c);
  }
  const w = await work(ctx, num(c.project), true);
  sameRevision(c.revision, w.p.revision);
  if (["message", "feedback", "publish", "upload", "deleteFile"].includes(String(c.action))) {
    await collaborate(w, c);
  } else {
    requireRule(!w.client, "فقط برای تیم پروژه.", 403);
    await updateProject(w, c);
  }
  await db.query(
    "UPDATE ws_projects SET updated_at=now(),revision=revision+1 WHERE org_id=$1 AND id=$2",
    [w.org.id, w.p.id]
  );
  return {};
}
