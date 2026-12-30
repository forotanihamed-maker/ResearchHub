// Test-only fixtures. Never inherit the app database, public search path or operator credentials.
import { randomUUID } from "node:crypto";
import { Pool } from "pg";

export async function testDatabase(url: string, fixture: string) {
  const address = new URL(url);
  if (
    !["localhost", "127.0.0.1"].includes(address.hostname) ||
    !["postgres:", "postgresql:"].includes(address.protocol) ||
    address.pathname !== "/madar_test" ||
    address.search ||
    address.hash
  ) {
    throw new Error("Use a local disposable madar_test database.");
  }
  const schema = "test_" + randomUUID().replaceAll("-", "");
  const pool = new Pool({
    connectionString: url,
    options: "-c search_path=" + schema,
    connectionTimeoutMillis: 5000,
  });
  async function close() {
    try {
      await pool.query("DROP SCHEMA IF EXISTS " + schema + " CASCADE");
    } finally {
      await pool.end();
    }
  }
  try {
    await pool.query("CREATE SCHEMA " + schema);
    const result = await pool.query("SELECT current_schema() AS name");
    if (result.rows[0].name !== schema) throw new Error("Missing isolated test schema");
    await pool.query(fixture);
    return { pool, close };
  } catch (error) {
    await close();
    throw error;
  }
}
