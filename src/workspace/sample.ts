// Sample content is opt-in and confined to local preview accounts.
export const sample = {
  name: "استودیو سپیدار",
  owner: "سارا مهری",
  admin: "پویان راد",
  staff: "نرگس یزدانی",
  duty: { title: "طراح گرافیک", responsibility: "طراحی کارت ویزیت و آماده‌سازی راهنمای هویت برند" },
  project: "بازطراحی هویت بصری",
  industry: "طراحی و معماری" as const,
  tasks: [
    { title: "بررسی نیازهای مشتری", stage: 0, weight: 3, status: "done" },
    { title: "انتخاب پالت رنگ", stage: 1, weight: 2, status: "done" },
    { title: "طراحی نشانه و لوگو", stage: 1, weight: 5, status: "done" },
    { title: "طراحی کارت ویزیت", stage: 2, weight: 3, status: "review" },
    { title: "آماده‌سازی راهنمای برند", stage: 2, weight: 2, status: "doing" },
    { title: "تحویل فایل‌های نهایی", stage: 4, weight: 1, status: "todo" },
  ] as const,
  second: "طراحی فضای نمایشگاه",
  note: "نسخهٔ اولیهٔ نشانه آماده است. منتظر بازخورد شما هستیم.",
};
