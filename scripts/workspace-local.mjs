// Local preview. Uses its own per-user PostgreSQL cluster and never migrates another database.
import { spawn, spawnSync } from "node:child_process";
import { randomBytes } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { createServer } from "node:net";
import pg from "pg";

const root = fileURLToPath(new URL("../", import.meta.url));
const local = join(process.env.LOCALAPPDATA || homedir(), "MadarWorkspace", "local-v3");
const cluster = join(local, "data");
const key = join(local, "local.key");
const bin = process.env.PG_BIN || (existsSync("D:/pgsql/bin/pg_ctl.exe") ? "D:/pgsql/bin" : "");
const host = "127.0.0.1";
function tool(file, args) {
  const result = spawnSync(join(bin, file + (process.platform === "win32" ? ".exe" : "")), args, {
    windowsHide: true,
    stdio: "inherit",
    timeout: 210000,
  });
  if (result.status !== 0) throw new Error(file + " failed. Check PG_BIN and the local log.");
}
async function port(preferred = 0) {
  const socket = createServer();
  await new Promise((ok, fail) => socket.once("error", fail).listen(preferred, host, ok));
  const n = socket.address().port;
  await new Promise((ok) => socket.close(ok));
  return n;
}
const running = () => existsSync(join(cluster, "postmaster.pid"));
const stop = () => {
  if (running()) tool("pg_ctl", ["-D", cluster, "-m", "fast", "-w", "-t", "180", "stop"]);
};
async function main() {
  if (process.argv.includes("--stop")) {
    stop();
    return;
  }
  const webPort = await port(Number(process.env.MADAR_PORT || 3181));
  const pgPort = await port();
  const fresh = !existsSync(join(cluster, "PG_VERSION"));
  if (running())
    throw new Error("Local cluster already running. Close the other local preview first.");
  mkdirSync(local, { recursive: true, mode: 0o700 });
  if (fresh) {
    if (!existsSync(key))
      writeFileSync(key, randomBytes(36).toString("hex") + "\n", { mode: 0o600, flag: "wx" });
    tool("initdb", [
      "-D",
      cluster,
      "-U",
      "madar",
      "--pwfile=" + key,
      "-A",
      "scram-sha-256",
      "--encoding=UTF8",
      "--locale=C",
    ]);
  }
  const password = readFileSync(key, "utf8").trim();
  if (!/^[a-f0-9]{72}$/.test(password)) throw new Error("Check local preview configuration.");
  const dsn = "postgresql://madar:" + password + "@" + host + ":" + pgPort + "/postgres";
  let owns = false;
  try {
    tool("pg_ctl", [
      "-D",
      cluster,
      "-l",
      join(local, "local.log"),
      "-o",
      "-h " + host + " -p " + pgPort,
      "-t",
      "180",
      "-w",
      "start",
    ]);
    owns = true;
    const db = new pg.Client({ connectionString: dsn, connectionTimeoutMillis: 15000 });
    await db.connect();
    try {
      const found = await db.query(
        "SELECT to_regclass('public.ws_accounts') AS accounts, (SELECT count(*) FROM pg_tables WHERE schemaname='public') AS tables"
      );
      if (!found.rows[0].accounts) {
        if (Number(found.rows[0].tables) !== 0) throw new Error("Use a new empty local database.");
        // Only create an initial schema in the dedicated blank preview cluster.
        const schema = readFileSync(join(root, "src", "workspace", "schema.sql"), "utf8");
        await db.query("BEGIN");
        await db.query(schema);
        await db.query("COMMIT");
      }
    } finally {
      await db.end();
    }
    const mode = process.argv.includes("--start") ? "start" : "dev";
    // Never reuse the database password or expose the operator key to client components.
    const operatorFile = join(local, "operator-key.txt");
    if (!existsSync(operatorFile))
      writeFileSync(operatorFile, randomBytes(32).toString("hex") + "\n", {
        mode: 0o600,
        flag: "wx",
      });
    const operatorKey = readFileSync(operatorFile, "utf8").trim();
    if (!/^[a-f0-9]{64}$/.test(operatorKey)) throw new Error("Invalid local operator key.");
    const env = {
      ...process.env,
      WORKSPACE_DATABASE_URL: dsn,
      WORKSPACE_LOCAL: "1",
      WORKSPACE_OPERATOR_KEY: operatorKey,
      NEXT_TELEMETRY_DISABLED: "1",
    };
    const child = spawn(
      process.execPath,
      [
        join(root, "node_modules", "next", "dist", "bin", "next"),
        mode,
        "--hostname",
        host,
        "--port",
        String(webPort),
      ],
      { cwd: root, env, windowsHide: true, stdio: "inherit" }
    );
    const interrupt = () => {
      if (!child.killed) child.kill();
    };
    process.once("SIGINT", interrupt);
    process.once("SIGTERM", interrupt);
    await new Promise((resolve, reject) => {
      child.once("error", reject);
      child.once("exit", (code) => {
        process.exitCode = code ?? 0;
        resolve();
      });
    });
  } finally {
    if (owns) stop();
  }
}
main().catch((e) => {
  console.error(
    "Local preview failed",
    e.code || e.name,
    "Check the local log, PG_BIN and MADAR_PORT."
  );
  process.exitCode = 1;
});
