// Fictional content for the public product tour and opt-in local preview accounts.
export const sample = {
  name: "استودیو سپیدار",
  owner: "سارا مهری",
  admin: "پویان راد",
  staff: "نرگس یزدانی",
  duty: { title: "طراح گرافیک", responsibility: "طراحی کارت ویزیت و آماده‌سازی راهنمای هویت برند" },
  project: "بازطراحی هویت بصری",
  industry: "طراحی و معماری" as const,
  tasks: [
    { title: "بررسی نیازهای مشتری", stage: 0, status: "done" },
    { title: "انتخاب پالت رنگ", stage: 1, status: "done" },
    { title: "طراحی نشانه و لوگو", stage: 1, status: "done" },
    { title: "طراحی کارت ویزیت", stage: 2, status: "review" },
    { title: "آماده‌سازی راهنمای برند", stage: 2, status: "doing" },
    { title: "تحویل فایل‌های نهایی", stage: 4, status: "todo" },
  ] as const,
  second: "طراحی فضای نمایشگاه",
  note: "نسخهٔ اولیهٔ نشانه آماده است. منتظر بازخورد شما هستیم.",
};
