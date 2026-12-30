import { NextRequest, NextResponse } from "next/server";
import { checkRateLimit, getClientIp } from "@/lib/rateLimit";
import { database, transaction } from "@/workspace/server/db";
import { authenticate, current, sessionKey } from "@/workspace/server/account";
import { scope, work } from "@/workspace/server/access";
import { command } from "@/workspace/server/commands";
import { download } from "@/workspace/server/collaboration";
import { localSample } from "@/workspace/server/sample";
import { snapshot } from "@/workspace/server/read";
import { num, record, str } from "@/workspace/input";
import { requireRule, RuleError } from "@/workspace/rules";
import type { Command } from "@/workspace/model";
export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
function failure(error: unknown) {
  if (error instanceof RuleError)
    return NextResponse.json({ error: error.message }, { status: error.status, headers });
  const code = (error as { code?: string })?.code;
  if (code === "23505")
    return NextResponse.json({ error: "این مورد قبلاً ثبت شده است." }, { status: 409, headers });
  if (code === "23503" || code === "23514")
    return NextResponse.json({ error: "داده وابسته معتبر نیست." }, { status: 409, headers });
  console.error("Workspace request failed", error instanceof Error ? error.name : "unknown");
  return NextResponse.json(
    { error: "دسترسی به فضای کاری ممکن نشد. اتصال پایگاه را بررسی کنید." },
    { status: 503, headers }
  );
}
const session = (req: NextRequest) => req.cookies.get(sessionKey)?.value ?? "";
export async function GET(req: NextRequest) {
  try {
    const query = req.nextUrl.searchParams;
    const org = query.has("org") ? num(Number(query.get("org"))) : undefined;
    const project = query.has("project") ? num(Number(query.get("project"))) : undefined;
    return await transaction(
      database(),
      async (db) => {
        const user = await current(db, session(req));
        if (query.has("file")) {
          requireRule(user && org && project, "دوباره وارد شوید.", 401);
          const file = await download(
            await work(await scope(db, user, org), project),
            num(Number(query.get("file")))
          );
          return new NextResponse(new Uint8Array(file.content), {
            headers: {
              ...headers,
              "Content-Type": "application/octet-stream",
              "Content-Disposition":
                "attachment; filename*=UTF-8''" +
                encodeURIComponent(file.name).replace(/'/g, "%27"),
              "X-Content-Type-Options": "nosniff",
            },
          });
        }
        return NextResponse.json(await snapshot(db, user, org, project), { headers });
      },
      true
    );
  } catch (error) {
    return failure(error);
  }
}
async function input(req: NextRequest): Promise<Command> {
  try {
    if (req.headers.get("content-type")?.startsWith("multipart/form-data")) {
      const form = await req.formData();
      const meta = record(JSON.parse(String(form.get("meta"))));
      return { ...meta, action: "upload", file: form.get("file") };
    }
    requireRule(req.headers.get("content-type")?.startsWith("application/json"));
    return record(await req.json());
  } catch {
    throw new RuleError("قالب درخواست معتبر نیست.");
  }
}
export async function POST(req: NextRequest) {
  try {
    const c = await input(req);
    const action = str(c.action, 40);
    const local =
      process.env.WORKSPACE_LOCAL === "1" &&
      ["localhost", "127.0.0.1"].includes(req.nextUrl.hostname);
    const auth =
      ["login", "register", "logout", "password"].includes(action) ||
      (local && action === "sample");
    const ip = getClientIp(req);
    if (auth && action !== "logout") {
      const limit = checkRateLimit(
        "work:" + action + ":" + ip,
        action === "register" ? 12 : 40,
        15 * 60000
      );
      requireRule(limit.allowed, "تعداد تلاش‌ها زیاد است. کمی بعد امتحان کنید.", 429);
    }
    const previous = session(req);
    if (auth) {
      const secret = await transaction(database(), (db) =>
        action === "sample" ? localSample(db, previous, c.role) : authenticate(db, c, previous)
      );
      const res = NextResponse.json({}, { headers });
      res.cookies.set(sessionKey, secret, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production" && !local,
        sameSite: "lax",
        path: "/",
        maxAge: secret ? 604800 : 0,
      });
      return res;
    }
    const result = await transaction(database(), async (db) => {
      const user = await current(db, previous);
      requireRule(user, "لطفاً دوباره وارد شوید.", 401);
      requireRule(
        checkRateLimit("work:account:" + user.id, 120, 60000).allowed,
        "درخواست‌های زیادی ارسال شده است.",
        429
      );
      return command(db, user, c);
    });
    return NextResponse.json(result, { headers });
  } catch (error) {
    return failure(error);
  }
}
