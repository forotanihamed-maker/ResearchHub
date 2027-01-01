import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import sitemap from "@/app/sitemap";
import robots from "@/app/robots";
import { publicMetadata, siteOrigin, structuredData } from "./site";

describe("public search metadata", () => {
  const base = "https://madar.example.org";
  beforeEach(() => {
    vi.stubEnv("WORKSPACE_LOCAL", "0");
    vi.stubEnv("MADAR_SITE_URL", base + "/");
  });
  afterEach(() => vi.unstubAllEnvs());

  it("publishes exactly the two canonical pages and one sitemap", () => {
    expect(siteOrigin()).toBe(base);
    expect(sitemap()).toEqual([{ url: base + "/" }, { url: base + "/project-management" }]);
    expect(robots().sitemap).toBe(base + "/sitemap.xml");
    for (const path of ["/", "/project-management"] as const) {
      const metadata = publicMetadata(path);
      expect(metadata.robots).toMatchObject({ index: true });
      expect(metadata.alternates?.canonical).toBe(base + path);
      expect(metadata.openGraph?.url).toBe(base + path);
      expect(structuredData(path)).toMatchObject({ url: base + path });
    }
    expect(publicMetadata("/").title).not.toBe(publicMetadata("/project-management").title);
  });

  it("never publishes the local preview even with a configured domain", () => {
    vi.stubEnv("WORKSPACE_LOCAL", "1");
    expect(publicMetadata("/").robots).toMatchObject({ index: false });
    expect(sitemap()).toEqual([]);
    expect(robots().sitemap).toBeUndefined();
  });

  it.each([
    "",
    "invalid",
    "http://madar.example.org",
    base + "/path",
    base + "?q=1",
    base + "#invite",
    "https://test@madar.example.org",
    "https://127.0.0.1",
  ])("omits public links for an unset or unusable origin %s", (value) => {
    vi.stubEnv("MADAR_SITE_URL", value);
    expect(siteOrigin()).toBeNull();
    expect(sitemap()).toEqual([]);
    const metadata = publicMetadata("/project-management");
    expect(metadata.robots).toMatchObject({ index: false });
    expect(metadata.alternates).toBeUndefined();
    expect(structuredData("/")).not.toHaveProperty("url");
  });
});
