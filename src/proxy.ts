import { NextResponse, NextRequest } from "next/server";

/**
 * Redirect the retired academic UI and allow the workspace and platform APIs.
 * For writes, verify the request origin and reject oversized declared lengths.
 * Content-Length can be missing. Set a hard body limit at the ingress as well.
 */

const MUTATING_METHODS = new Set(["POST", "PUT", "PATCH", "DELETE"]);
const MAX_BODY_BYTES = 100 * 1024; // 100 KB — this app's JSON payloads
// Coarse request ceiling. The workspace separately enforces a 4 MiB limit per file.
const MAX_MULTIPART_BODY_BYTES = 11 * 1024 * 1024; // 11 MB

export function proxy(req: NextRequest) {
  const path = req.nextUrl.pathname;
  if (path.startsWith("/dashboard") || path.startsWith("/invite/")) {
    return NextResponse.redirect(new URL("/workspace", req.url));
  }
  if (!/^\/api\/(work|platform)\/?$/.test(path))
    return NextResponse.json({ error: "این مسیر در نسخهٔ سازمانی فعال نیست." }, { status: 404 });
  if (req.headers.get("sec-fetch-site") === "cross-site" && MUTATING_METHODS.has(req.method)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }
  if (!MUTATING_METHODS.has(req.method)) {
    return NextResponse.next();
  }

  // ---- 1. Body size guard ----
  const contentType = req.headers.get("content-type") ?? "";
  const isMultipart = contentType.startsWith("multipart/form-data");
  // A company draft can include a logo, 100 unit names and 20 multi-stage workflows.
  const bodyLimit = path.startsWith("/api/platform")
    ? 320 * 1024
    : isMultipart
      ? MAX_MULTIPART_BODY_BYTES
      : MAX_BODY_BYTES;

  const contentLength = req.headers.get("content-length");
  if (contentLength && Number(contentLength) > bodyLimit) {
    return NextResponse.json({ error: "Request body too large" }, { status: 413 });
  }

  // ---- 2. CSRF / Origin guard ----
  const origin = req.headers.get("origin");
  const referer = req.headers.get("referer");

  let sourceOrigin: string | null = origin;
  if (!sourceOrigin && referer) {
    try {
      sourceOrigin = new URL(referer).origin;
    } catch {
      return NextResponse.json({ error: "Invalid referer" }, { status: 403 });
    }
  }

  // Build the origin this server itself is being addressed as, from the
  // actual incoming Host header — NOT from `req.nextUrl.origin`, which in
  // local dev can silently normalize to "localhost" regardless of the
  // Host header actually sent (e.g. requests to 127.0.0.1). Using Host
  // directly keeps this correct in both dev and behind Vercel's proxy
  // (which sets x-forwarded-proto/Host correctly).
  const host = req.headers.get("host");
  const proto = req.headers.get("x-forwarded-proto") ?? req.nextUrl.protocol.replace(":", "");
  const expectedOrigin = host ? `${proto}://${host}` : req.nextUrl.origin;

  if (!sourceOrigin || (sourceOrigin && sourceOrigin !== expectedOrigin)) {
    return NextResponse.json({ error: "Cross-site request blocked" }, { status: 403 });
  }

  return NextResponse.next();
}

export const config = {
  matcher: ["/api/:path*", "/dashboard/:path*", "/invite/:path*"],
};
