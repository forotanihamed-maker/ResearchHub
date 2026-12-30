import { NextRequest } from "next/server";
import { describe, expect, it, vi } from "vitest";
import { checkRateLimit } from "./lib/rateLimit";
import { proxy } from "./proxy";

const origin = "https://madar.example.org";
function request(path: string, headers: Record<string, string> = {}, method = "POST") {
  return proxy(new NextRequest(origin + path, { method, headers }));
}

describe("workspace request boundary", () => {
  it("keeps bookmarks working and retires the old APIs", () => {
    for (const path of ["/dashboard/projects", "/invite/old"]) {
      expect(request(path, {}, "GET").headers.get("location")).toBe(origin + "/workspace");
    }
    expect(request("/api/projects", {}, "GET").status).toBe(404);
    expect(request("/api/work/old", {}, "GET").status).toBe(404);
  });

  it.each(["/api/work", "/api/platform"])("checks the origin of writes to %s", (path) => {
    expect(request(path, {}, "GET").status).toBe(200);
    expect(request(path).status).toBe(403);
    expect(request(path, { origin: "https://other.example.org" }).status).toBe(403);
    expect(request(path, { origin, "sec-fetch-site": "cross-site" }).status).toBe(403);
    expect(request(path, { origin }).status).toBe(200);
    expect(request(path, { referer: origin + "/workspace" }).status).toBe(200);
  });

  it("uses distinct declared size limits for drafts, work commands and uploads", () => {
    const headers = { origin, "content-length": String(150 * 1024) };
    expect(request("/api/work", headers).status).toBe(413);
    expect(request("/api/platform", headers).status).toBe(200);
    expect(request("/api/work", { ...headers, "content-type": "multipart/form-data" }).status).toBe(
      200
    );
    expect(request("/api/platform", { origin, "content-length": String(321 * 1024) }).status).toBe(
      413
    );
  });

  it("limits each key independently until the window ends", () => {
    vi.useFakeTimers();
    try {
      expect(checkRateLimit("first", 1, 1000).allowed).toBe(true);
      expect(checkRateLimit("first", 1, 1000).allowed).toBe(false);
      expect(checkRateLimit("second", 1, 1000).allowed).toBe(true);
      vi.advanceTimersByTime(1000);
      expect(checkRateLimit("first", 1, 1000).allowed).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });
});
