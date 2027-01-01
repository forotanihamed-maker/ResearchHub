import type { MetadataRoute } from "next";
import { siteOrigin } from "@/lib/site";

export const dynamic = "force-dynamic";

export default function robots(): MetadataRoute.Robots {
  const origin = siteOrigin();
  // Crawlers must be able to see the noindex directive on private pages.
  return {
    rules: { userAgent: "*", allow: "/" },
    ...(origin && { sitemap: origin + "/sitemap.xml" }),
  };
}
