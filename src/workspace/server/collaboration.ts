import { validateFileType } from "@/lib/validation";
import { bool, num, str } from "../input";
import type { Command } from "../model";
import { permit, requireRule } from "../rules";
import type { Work } from "./access";
import { one } from "./db";
export async function download(ctx: Work, id: number) {
  const { db, p, org, client } = ctx;
  permit(!client || p.share_files);
  return one<{ name: string; content: Buffer }>(
    db,
    "SELECT name,content FROM ws_files WHERE org_id=$1 AND project_id=$2 AND id=$3 AND ($4 OR shared)",
    [org.id, p.id, id, !client]
  );
}
export async function collaborate(ctx: Work, c: Command) {
  const { db, user, p, org, client, manage } = ctx;
  const base = [org.id, p.id, user.id];
  if (c.action === "message") {
    const shared = client || bool(c.shared);
    permit(!shared || client || manage);
    await db.query(
      "INSERT INTO ws_messages(org_id,project_id,author,body,shared) VALUES($1,$2,$3,$4,$5)",
      [...base, str(c.body, 2500), shared]
    );
    return;
  }
  if (c.action === "feedback") {
    permit(client && p.share_progress && p.reported_at);
    const accepted = bool(c.accepted),
      comment = str(c.comment, 1000, accepted ? 0 : 1);
    await db.query(
      `INSERT INTO ws_reviews(org_id,project_id,account_id,report_time,accepted,comment)
 SELECT org_id,id,$3,reported_at,$4,$5 FROM ws_projects WHERE org_id=$1 AND id=$2`,
      [...base, accepted, comment]
    );
    return;
  }
  permit(!client);
  if (c.action === "upload") {
    const f = c.file;
    requireRule(
      f instanceof File && f.size > 0 && f.size <= 4 * 1024 * 1024,
      "حداکثر اندازه هر فایل ۴ مگابایت است."
    );
    requireRule(validateFileType(f.name, f.type), "این نوع فایل پشتیبانی نمی‌شود.");
    const shared = bool(c.shared);
    permit(!shared || manage);
    await db.query(
      "INSERT INTO ws_files(org_id,project_id,author,name,content,shared) VALUES($1,$2,$3,$4,$5,$6)",
      [...base, str(f.name, 255), Buffer.from(await f.arrayBuffer()), shared]
    );
    return;
  }
  if (c.action === "publish") {
    permit(manage);
    await one(
      db,
      "UPDATE ws_files SET shared=$4 WHERE org_id=$1 AND project_id=$2 AND id=$3 RETURNING id",
      [org.id, p.id, num(c.id), bool(c.shared)]
    );
    return;
  }
  if (c.action === "deleteFile") {
    await one(
      db,
      "DELETE FROM ws_files WHERE org_id=$1 AND project_id=$2 AND id=$4 AND (author=$3 OR $5) RETURNING id",
      [...base, num(c.id), manage]
    );
    return;
  }
  requireRule(false);
}
