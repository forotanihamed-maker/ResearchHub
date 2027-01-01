import { Suspense } from "react";
import { Workspace } from "@/workspace/ui/Workspace";
export const metadata = { title: "فضای کار | مدار" };
export const dynamic = "force-dynamic";
export default function WorkspacePage() {
  return (
    <Suspense fallback={<p>در حال آماده‌سازی…</p>}>
      <Workspace local={process.env.WORKSPACE_LOCAL === "1"} />
    </Suspense>
  );
}
