import { structuredData, type PublicPath } from "@/lib/site";

export function StructuredData({ path }: { path: PublicPath }) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify(structuredData(path)).replace(/</g, "\\u003c"),
      }}
    />
  );
}
