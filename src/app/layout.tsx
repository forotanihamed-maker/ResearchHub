import type { Metadata } from "next";
import { privateRobots } from "@/lib/site";
import "./globals.css";
import "@/workspace/ui/workspace.css";
import { QueryProvider } from "@/components/providers/QueryProvider";

export const metadata: Metadata = {
  title: "مدار | مدیریت پروژه و همکاری تیمی",
  robots: privateRobots,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="fa" dir="rtl">
      <body>
        <QueryProvider>{children}</QueryProvider>
      </body>
    </html>
  );
}
