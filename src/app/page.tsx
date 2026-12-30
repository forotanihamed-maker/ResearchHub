import { Entry } from "@/workspace/ui/Entry";
export const dynamic = "force-dynamic";
export default function Page() {
  return <Entry initial="landing" local={process.env.WORKSPACE_LOCAL === "1"} />;
}
