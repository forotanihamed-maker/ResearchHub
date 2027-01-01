import type { MetadataRoute } from "next";
import { pages, siteOrigin } from "@/lib/site";

export const dynamic = "force-dynamic";

export default function sitemap(): MetadataRoute.Sitemap {
  const origin = siteOrigin();
  return origin ? Object.keys(pages).map((path) => ({ url: origin + path })) : [];
}
