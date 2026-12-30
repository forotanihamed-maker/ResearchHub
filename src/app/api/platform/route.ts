import { NextRequest, NextResponse } from "next/server";
import { database, transaction } from "@/workspace/server/db";
import {
  operatorLogin,
  operatorLogout,
  operatorAction,
  operatorDetails,
  platformOverview,
} from "@/workspace/server/platform";
import { RuleError, requireRule } from "@/workspace/rules";
import { record } from "@/workspace/input";
import { getClientIp, checkRateLimit } from "@/lib/rateLimit";

export const dynamic = "force-dynamic";
const cookie = "madar_operator";
const session = (request: NextRequest) => request.cookies.get(cookie)?.value ?? "";
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
function failure(e: unknown) {
  if (e instanceof RuleError) return json({ error: e.message }, e.status);
  if ((e as { code?: string })?.code === "23505")
    return json({ error: "درخواست یا نام واحد و فرایند تکراری است. فهرست را تازه کنید." }, 409);
  if (e instanceof SyntaxError) return json({ error: "درخواست معتبر نیست." }, 400);
  console.error("Platform request failed", e instanceof Error ? e.name : "unknown");
  return json({ error: "ارتباط با پنل مدیریت برقرار نشد." }, 503);
}
export async function GET(req: NextRequest) {
  try {
    const detail = req.nextUrl.searchParams.get("detail");
    if (detail !== null)
      return json(
        await transaction(
          database(),
          (db) => operatorDetails(db, session(req), Number(detail)),
          true
        )
      );
    return json(
      await transaction(
        database(),
        (db) => platformOverview(db, session(req), req.nextUrl.searchParams),
        true
      )
    );
  } catch (e) {
    return failure(e);
  }
}
export async function POST(req: NextRequest) {
  try {
    requireRule(req.headers.get("content-type")?.startsWith("application/json"));
    const c = record(await req.json());
    const previous = session(req);
    if (c.action === "login" || c.action === "logout") {
      if (c.action === "login")
        requireRule(
          checkRateLimit("operator:" + getClientIp(req), 10, 15 * 60000).allowed,
          "تعداد تلاش‌ها زیاد است. بعداً دوباره امتحان کنید.",
          429
        );
      const value = await transaction(database(), async (db) => {
        if (c.action === "login") return operatorLogin(db, c.key, previous);
        await operatorLogout(db, previous);
        return "";
      });
      const res = json({});
      const local =
        process.env.WORKSPACE_LOCAL === "1" &&
        ["localhost", "127.0.0.1"].includes(req.nextUrl.hostname);
      res.cookies.set(cookie, value, {
        httpOnly: true,
        sameSite: "strict",
        secure: !local,
        path: "/api/platform",
        maxAge: value ? 7200 : 0,
      });
      return res;
    }
    const result = await transaction(database(), (db) => operatorAction(db, previous, c));
    return json(result ?? {});
  } catch (e) {
    return failure(e);
  }
}
