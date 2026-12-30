import type { Metadata } from "next";
import "./globals.css";
import "@/workspace/ui/workspace.css";
import { QueryProvider } from "@/components/providers/QueryProvider";

export const metadata: Metadata = {
  title: "مدار | مدیریت پروژه و همکاری تیمی",
  description: "مدیریت کارهای تیم، پیگیری پیشرفت و تحویل پروژه به مشتری در یک فضای اختصاصی.",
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
