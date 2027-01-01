import type { Metadata } from "next";

export const pages = {
  "/": {
    title: "مدار | نرم‌افزار مدیریت پروژه و کار تیمی فارسی",
    description:
      "در مدار برای شرکت خود فضای کاری بسازید، اعضا را دعوت کنید و پروژه، وظایف و فایل‌های تیم را در یک‌جا مدیریت کنید. شروع رایگان برای سه عضو.",
  },
  "/project-management": {
    title: "مدیریت پروژه آنلاین، تأیید کار و تحویل به مشتری | مدار",
    description:
      "در نمونهٔ تعاملی مدار، کار تیم را تأیید کنید و نمای مشتری را ببینید. فرایندهای قابل تنظیم و طرح‌های اشتراک تیمی را مقایسه کنید.",
  },
} as const;
export type PublicPath = keyof typeof pages;

// Never build canonical links from a request Host, a preview URL or an invitation.
export function siteOrigin() {
  if (process.env.WORKSPACE_LOCAL === "1") return null;
  const value = process.env.MADAR_SITE_URL?.trim();
  if (!value) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      url.pathname !== "/" ||
      url.search ||
      url.hash ||
      !url.hostname.includes(".") ||
      /(?:^|\.)(?:localhost|local|invalid)$/.test(url.hostname) ||
      /^\d+(?:\.\d+){3}$/.test(url.hostname)
    )
      return null;
    return url.origin;
  } catch {
    return null;
  }
}

export const privateRobots = { index: false, follow: false } as const;

export function publicMetadata(path: PublicPath): Metadata {
  const origin = siteOrigin();
  const content = pages[path];
  const images = origin
    ? [
        {
          url: origin + "/madar-share.jpg",
          width: 1200,
          height: 630,
          alt: "مدار، مدیریت پروژه و همکاری تیمی",
        },
      ]
    : undefined;
  return {
    ...content,
    robots: origin ? { index: true, follow: true, "max-image-preview": "large" } : privateRobots,
    alternates: origin ? { canonical: origin + path } : undefined,
    openGraph: {
      ...content,
      type: "website",
      siteName: "مدار",
      locale: "fa_IR",
      url: origin ? origin + path : undefined,
      images,
    },
    twitter: { ...content, card: "summary_large_image", images },
  };
}

export function structuredData(path: PublicPath) {
  const origin = siteOrigin();
  const link = origin ? { url: origin + path } : {};
  const info = {
    "@context": "https://schema.org",
    name: "مدار",
    inLanguage: "fa-IR",
    description: pages[path].description,
    ...link,
  };
  if (path === "/") return { ...info, "@type": "WebSite" };
  return {
    ...info,
    "@type": "WebApplication",
    applicationCategory: "BusinessApplication",
    operatingSystem: "Web",
    featureList: [
      "مدیریت وظایف",
      "فرایندهای قابل تنظیم",
      "تأیید وظایف و دریافت بازخورد",
      "پرتال مشتری",
    ],
    offers: { "@type": "Offer", name: "طرح رایگان", price: "0", priceCurrency: "IRR" },
    ...(origin && { image: origin + "/madar-share.jpg" }),
  };
}
