import { Pool, type PoolClient, type QueryResultRow } from "pg";
import { RuleError, requireRule } from "../rules";
export type DB = PoolClient;
let workspacePool: Pool | undefined;
export function database() {
  const connectionString = process.env.WORKSPACE_DATABASE_URL;
  if (!connectionString)
    throw new RuleError("پایگاه فضای کاری آماده نیست. راهنمای اجرای محلی را ببینید.", 503);
  return (workspacePool ??= new Pool({
    connectionString,
    max: 8,
    connectionTimeoutMillis: 6000,
    idleTimeoutMillis: 30000,
    statement_timeout: 10000,
  }));
}
export async function transaction<T>(pool: Pool, run: (db: DB) => Promise<T>, readOnly = false) {
  const db = await pool.connect();
  try {
    await db.query(readOnly ? "BEGIN ISOLATION LEVEL REPEATABLE READ READ ONLY" : "BEGIN");
    const value = await run(db);
    await db.query("COMMIT");
    return value;
  } catch (e) {
    await db.query("ROLLBACK").catch(() => undefined);
    throw e;
  } finally {
    db.release();
  }
}
export async function rows<T extends QueryResultRow>(db: DB, text: string, params: unknown[] = []) {
  return (await db.query<T>(text, params)).rows;
}
export async function one<T extends QueryResultRow>(db: DB, text: string, params: unknown[]) {
  const [row] = await rows<T>(db, text, params);
  requireRule(row, "مورد درخواستی پیدا نشد.", 404);
  return row;
}
