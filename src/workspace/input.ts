import { colors, industries, phaseLabels, stageColors, type Command, type Stage } from "./model";
import { requireRule } from "./rules";
export function record(v: unknown): Command {
  requireRule(v && typeof v === "object" && !Array.isArray(v));
  return v as Command;
}
export function str(v: unknown, max = 90, min = 1) {
  requireRule(
    typeof v === "string" && v.trim().length >= min && v.trim().length <= max && !v.includes("\0"),
    "طول یا قالب متن معتبر نیست."
  );
  return v.trim();
}
export function num(v: unknown, min = 1, max = 2147483647) {
  requireRule(
    typeof v === "number" && Number.isInteger(v) && v >= min && v <= max,
    "مقدار عددی معتبر نیست."
  );
  return v;
}
export function bool(v: unknown) {
  requireRule(typeof v === "boolean");
  return v;
}
export function key<T extends object>(v: unknown, values: T): keyof T {
  requireRule(typeof v === "string" && Object.hasOwn(values, v));
  return v as keyof T;
}
export function ids(v: unknown, min = 1, max = 2147483647) {
  requireRule(Array.isArray(v) && v.length <= 500);
  return [...new Set(v.map((x) => num(x, min, max)))];
}
export function date(v: unknown) {
  if (v === null || v === "") return null;
  const s = str(v, 10, 10);
  requireRule(
    /^\d{4}-\d\d-\d\d$/.test(s) &&
      Number.isFinite(Date.parse(s)) &&
      new Date(s).toISOString().startsWith(s) &&
      Number(s.slice(0, 4)) >= 1000,
    "تاریخ معتبر نیست."
  );
  return s;
}
export function stages(input: unknown): Stage[] {
  requireRule(
    Array.isArray(input) && input.length > 0 && input.length <= 20,
    "الگو باید بین یک تا بیست مرحله داشته باشد."
  );
  const result = input.map((v) => {
    const s = record(v),
      color = str(s.color);
    requireRule(stageColors.includes(color));
    return { name: str(s.name, 60), color, phase: key(s.phase, phaseLabels) };
  });
  requireRule(new Set(result.map((s) => s.name)).size === result.length, "نام مراحل تکراری است.");
  return result;
}
export function identity(c: Command) {
  const color = str(c.color),
    logo = str(c.logo ?? "", 70000, 0),
    days = ids(c.days, 0, 6);
  requireRule(days.length && colors.includes(color), "رنگ و روزهای کاری را انتخاب کنید.");
  if (logo) {
    const m = logo.match(/^data:image\/(png|jpeg);base64,([A-Za-z0-9+/]+=*)$/);
    requireRule(
      m && (m[1] === "png" ? m[2].startsWith("iVBORw0KGgo") : m[2].startsWith("/9j/")),
      "لوگو باید PNG یا JPG باشد."
    );
  }
  return [
    str(c.name),
    key(c.industry, industries),
    str(c.contact ?? "", 160, 0),
    color,
    logo,
    days,
  ] as const;
}
