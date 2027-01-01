import { Entry } from "@/workspace/ui/Entry";
import { StructuredData } from "@/components/StructuredData";
import { publicMetadata } from "@/lib/site";

export const dynamic = "force-dynamic";
export const generateMetadata = () => publicMetadata("/");

export default function Page() {
  return (
    <>
      <StructuredData path="/" />
      <Entry initial="landing" local={process.env.WORKSPACE_LOCAL === "1"} />
    </>
  );
}
