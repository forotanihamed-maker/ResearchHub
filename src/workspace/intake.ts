import { sanitizeEmail } from "@/lib/validation";
import { bool, date, identity, key, num, record, stages, str } from "./input";
import {
  plans,
  paymentNames,
  preset,
  type Command,
  type Configuration,
  type OrganizationDraft,
  type Terms,
} from "./model";
import { requireRule } from "./rules";

export function contractInput(c: Command) {
  const plan = key(c.plan, plans);
  const capacity = c.capacity == null ? null : num(c.capacity, 1, 100000);
  const t = record(c.terms);
  const terms: Terms = {
    months: num(t.months, 1, 120),
    start: date(t.start),
    price: num(t.price, 0, 999999999999),
    discount: num(t.discount, 0, 100),
    payment: key(t.payment, paymentNames),
    service: bool(t.service),
    trial: bool(t.trial),
  };
  if (terms.start)
    requireRule(
      terms.start >= "2000-01-01" && terms.start < "2200-01-01",
      "تاریخ شروع معتبر نیست."
    );
  return { plan, capacity, terms };
}
export function configuration(c: Command): Configuration {
  const names = c.units ?? [],
    flows = c.templates ?? [];
  requireRule(
    Array.isArray(names) && names.length <= 100 && Array.isArray(flows) && flows.length <= 20,
    "حداکثر ۱۰۰ واحد و ۲۰ فرایند مجاز است."
  );
  const units = names.map((name) => str(name));
  const templates = flows.map((item) => {
    const t = record(item);
    return { name: str(t.name), stages: stages(t.stages) };
  });
  requireRule(new Set(units).size === units.length, "نام واحدها تکراری است.");
  requireRule(
    new Set(templates.map((t) => t.name)).size === templates.length,
    "نام فرایندها تکراری است."
  );
  return { units, templates };
}
export function intakeInput(c: Command): OrganizationDraft {
  const [name, industry, contact, color, logo] = identity({ ...c, days: [0, 1, 2, 3, 4] });
  const owner_email = sanitizeEmail(c.owner_email);
  requireRule(owner_email, "ایمیل مالک معتبر نیست.");
  const setup = configuration(c);
  if (!setup.templates.length) {
    for (const label of new Set(["عمومی" as const, industry]))
      setup.templates.push({ name: label, stages: preset(label) });
  }
  return {
    name,
    industry,
    contact,
    color,
    logo,
    ...contractInput(c),
    ...setup,
    owner_email,
    owner_name: str(c.owner_name, 90, 2),
    owner_phone: str(c.owner_phone ?? "", 40, 0),
    notes: str(c.notes ?? "", 1500, 0),
  };
}
