import { Entry } from "@/workspace/ui/Entry";
export const metadata = { title: "ساخت حساب | مدار" };
export const dynamic = "force-dynamic";
export default function Page() {
  return <Entry initial="register" local={process.env.WORKSPACE_LOCAL === "1"} />;
}
