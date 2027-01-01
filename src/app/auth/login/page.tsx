import { Entry } from "@/workspace/ui/Entry";
export const metadata = { title: "ورود به حساب | مدار" };
export const dynamic = "force-dynamic";
export default function Page() {
  return <Entry initial="login" local={process.env.WORKSPACE_LOCAL === "1"} />;
}
