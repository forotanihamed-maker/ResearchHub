import bcrypt from "bcryptjs";
import { createHash, randomBytes } from "node:crypto";
import type { Account, Command } from "../model";
import { isValidPassword, sanitizeEmail } from "@/lib/validation";
import { str } from "../input";
import { requireRule } from "../rules";
import { one, rows, type DB } from "./db";
export const sessionKey = "work_v3_session";
export const token = () => randomBytes(32).toString("hex");
export const digest = (value: string) => createHash("sha256").update(value).digest("hex");
export async function current(db: DB, session: string) {
  if (!/^[a-f0-9]{64}$/.test(session)) return null;
  const [user] = await rows<Account>(
    db,
    `SELECT a.id,a.name,a.email FROM ws_sessions s JOIN ws_accounts a ON a.id=s.account_id
 WHERE s.digest=$1 AND s.expires_at>now()`,
    [digest(session)]
  );
  return user ?? null;
}
function password(v: unknown) {
  requireRule(isValidPassword(v), "رمز باید حداقل ۸ نویسه و حداکثر ۷۲ بایت باشد.");
  return v;
}
async function issue(db: DB, id: number, previous: string) {
  const secret = token();
  await db.query(
    "DELETE FROM ws_sessions WHERE digest=$1 OR (account_id=$2 AND expires_at<=now())",
    [digest(previous), id]
  );
  await db.query(
    "INSERT INTO ws_sessions(digest,account_id,expires_at) VALUES($1,$2,now()+interval '7 days')",
    [digest(secret), id]
  );
  return secret;
}
export async function authenticate(db: DB, c: Command, previous: string) {
  if (c.action === "logout") {
    await db.query("DELETE FROM ws_sessions WHERE digest=$1", [digest(previous)]);
    return "";
  }
  if (c.action === "password") {
    const user = await current(db, previous);
    requireRule(user, "دوباره وارد شوید.", 401);
    const next = password(c.newPassword);
    const { password_hash } = await one<{ password_hash: string }>(
      db,
      "SELECT password_hash FROM ws_accounts WHERE id=$1 FOR UPDATE",
      [user.id]
    );
    requireRule(
      typeof c.password === "string" &&
        c.password !== next &&
        (await bcrypt.compare(c.password, password_hash)),
      "رمز فعلی درست نیست یا رمز تازه تکراری است."
    );
    await db.query("UPDATE ws_accounts SET password_hash=$2 WHERE id=$1", [
      user.id,
      await bcrypt.hash(next, 12),
    ]);
    await db.query("DELETE FROM ws_sessions WHERE account_id=$1", [user.id]);
    return issue(db, user.id, previous);
  }
  const email = sanitizeEmail(c.email);
  requireRule(email, "ایمیل معتبر وارد کنید.");
  const secret = password(c.password);
  if (c.action === "register") {
    const name = str(c.name, 90, 2);
    const { id } = await one<{ id: number }>(
      db,
      "INSERT INTO ws_accounts(name,email,password_hash) VALUES($1,$2,$3) RETURNING id",
      [name, email, await bcrypt.hash(secret, 12)]
    );
    return issue(db, id, previous);
  }
  requireRule(c.action === "login");
  const [user] = await rows<{ id: number; password_hash: string }>(
    db,
    "SELECT id,password_hash FROM ws_accounts WHERE email=$1 FOR SHARE",
    [email]
  );
  requireRule(
    user && (await bcrypt.compare(secret, user.password_hash)),
    "ایمیل یا رمز عبور درست نیست.",
    401
  );
  return issue(db, user.id, previous);
}
