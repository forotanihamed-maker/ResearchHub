export const roles = {
  owner: "مالک سازمان",
  admin: "مدیر سازمان",
  staff: "کارمند",
  client: "مشتری",
} as const;
export type Role = keyof typeof roles;
export const admin = (role: Role) => role === "owner" || role === "admin";
export const plans = {
  free: { name: "رایگان", seats: 3 },
  start: { name: "آغاز", seats: 10 },
  pro: { name: "حرفه‌ای", seats: 30 },
  enterprise: { name: "سازمانی", seats: null },
} as const;
export type Plan = keyof typeof plans;
export const modes = { simple: "وزن یکسان", weighted: "وزن‌دار", manual: "گزارش دستی" };
export type Mode = keyof typeof modes;
export const statuses = {
  todo: "شروع نشده",
  doing: "در حال انجام",
  review: "در انتظار تأیید",
  done: "تکمیل شده",
  cancelled: "لغو شده",
};
export type Status = keyof typeof statuses;
export const priorities = { low: "کم", medium: "متوسط", high: "زیاد" };
export const weights = [1, 2, 3, 5, 8, 13];
export const colors = ["#087969", "#2459bd", "#7450bf", "#ae4827", "#a33162", "#226578"];
export const stageColors = [
  "#74829b",
  "#3678da",
  "#8154cc",
  "#dd8735",
  "#b94872",
  "#12977c",
  "#107080",
];
export const phaseLabels = { todo: "شروع نشده", doing: "در حال اجرا", done: "تحویل" };
export type Stage = { name: string; color: string; phase: keyof typeof phaseLabels };
export type Template = { id: number; name: string; stages: Stage[] };
export const industries = {
  عمومی: ["برنامه‌ریزی", "اجرا", "تحویل"],
  "فناوری و نرم‌افزار": ["تحلیل", "طراحی", "توسعه", "آزمون", "تحویل"],
  "ساختمان و عمران": ["برآورد", "طراحی نقشه", "تأمین مصالح", "اجرا", "تحویل"],
  "طراحی و معماری": ["نیازسنجی", "طرح اولیه", "طراحی تفصیلی", "بازبینی", "تحویل"],
  "تبلیغات و بازاریابی": ["دریافت سفارش", "ایده‌پردازی", "تولید محتوا", "تأیید مشتری", "انتشار"],
  "فنی و مهندسی": ["امکان‌سنجی", "طراحی", "ساخت", "کنترل کیفیت", "تحویل"],
  خدمات: ["ثبت سفارش", "بررسی", "انجام کار", "تحویل"],
};
export function preset(industry: keyof typeof industries): Stage[] {
  return industries[industry].map((name, i, list) => ({
    name,
    color: stageColors[i === list.length - 1 ? 5 : i],
    phase: i === 0 ? "todo" : i === list.length - 1 ? "done" : "doing",
  }));
}
export type Person = { id: number; name: string };
export type Account = Person & { email: string };
export type Duty = { title: string; responsibility: string };
export const setupLabels = {
  pending: "در انتظار تماس",
  active: "در حال راه‌اندازی",
  done: "انجام شد",
};
export type SetupStatus = keyof typeof setupLabels;
export type Org = Person & {
  role: Role;
  industry: keyof typeof industries;
  contact: string;
  color: string;
  logo: string;
  days: number[];
  revision: number;
  capacity?: number | null;
  status?: SubscriptionState;
  ends_at?: string | null;
  starts_at?: string | null;
  support_until?: string | null;
  plan?: Plan;
  requested?: Plan | null;
  setup_status?: SetupStatus | null;
  setup_contact?: string;
};
export type Member = Person & {
  role: Role;
  unit_id: number | null;
  active: boolean;
  email?: string;
};
export type Invitation = { id: number; email: string; role: Role; expires_at: string };
export type Task = {
  id: number;
  project_id: number;
  title: string;
  description: string;
  stage: number;
  assignee: number | null;
  priority: keyof typeof priorities;
  status: Status;
  deadline: string | null;
  approval: boolean | null;
  weight: number;
  feedback: string;
};
export type Timeline = {
  id: number;
  name: string;
  event: string;
  before_value: number | null;
  after_value: number | null;
  created_at: string;
};
export type Note = { id: number; name: string; body: string; shared: boolean; created_at: string };
export type Attachment = {
  id: number;
  name: string;
  author: number;
  size: number;
  shared: boolean;
};
export type Review = {
  name: string;
  accepted: boolean;
  comment: string;
  created_at: string;
  report_time: string;
  account_id: number;
};
export type Summary = Person & {
  closed: boolean;
  stage?: number;
  stages?: Stage[];
  deadline?: string | null;
  reported?: number | null;
  reported_at?: string | null;
  calculated?: number | null;
  mode?: Mode;
  review_count?: number;
  todo_count?: number;
};
export type Portal = Summary & {
  revision: number;
  messages: Note[];
  files: Attachment[];
  reviews: Review[];
  client: true;
  share_files: boolean;
};
export type Project = Required<Summary> & {
  description: string;
  revision: number;
  approval: boolean;
  team: number[];
  duties: Record<number, Duty>;
  tasks: Task[];
  history: Timeline[];
  messages: Note[];
  reviews: Review[];
  files: Attachment[];
  client: false;
  manage: boolean;
  share_progress: boolean;
  share_stages: boolean;
  share_deadline: boolean;
  share_files: boolean;
};
export type Snapshot = {
  user: Account | null;
  orgs: Pick<Org, "id" | "name" | "role">[];
  org?: Org;
  members: Member[];
  units: Person[];
  invites: Invitation[];
  templates: Template[];
  projects: Summary[];
  project?: Project | Portal;
  myTasks: Task[];
};
export type IntakeState = "draft" | "pending" | "expired" | "revoked" | "accepted";
export type SubscriptionState = "active" | "scheduled" | "suspended" | "expired";
export const intakeNames = {
  draft: "پیش‌نویس",
  pending: "منتظر پذیرش",
  expired: "دعوت منقضی",
  revoked: "دعوت باطل",
  accepted: "تحویل شده",
};
export const statusNames = {
  active: "فعال",
  scheduled: "شروع در آینده",
  suspended: "تعلیق",
  expired: "منقضی",
};
export const paymentNames = { unpaid: "پرداخت نشده", partial: "پرداخت بخشی", paid: "تسویه شده" };
export type Terms = {
  months: number;
  start: string | null;
  price: number;
  discount: number;
  payment: keyof typeof paymentNames;
  service: boolean;
  trial: boolean;
};
export type Configuration = { units: string[]; templates: Omit<Template, "id">[] };
export type OrganizationDraft = Configuration & {
  name: string;
  industry: Org["industry"];
  color: string;
  contact: string;
  logo: string;
  plan: Plan;
  capacity: number | null;
  terms: Terms;
  notes: string;
  owner_name: string;
  owner_email: string;
  owner_phone: string;
};
export type AdminDetails = OrganizationDraft & {
  id: number;
  revision: number;
  handoff: IntakeState | null;
  expires_at: string | null;
  accepted_at: string | null;
  starts_at: string | null;
  ends_at: string | null;
  status: SubscriptionState;
  support_until: string | null;
  events: { action: string; created_at: string; details: string }[];
};
export type OwnerOffer = {
  name: string;
  plan: Plan;
  capacity: number | null;
  months: number;
  start: string | null;
  expires_at: string;
};
export type ProvisionResult = {
  org?: number;
  token?: string;
  expires_at?: string;
  revision?: number;
};
export type PlatformOrg = Pick<Org, "id" | "name" | "industry" | "revision"> & {
  plan: Plan;
  requested: Plan | null;
  seats: number;
  capacity: number | null;
  owner_name: string | null;
  handoff: IntakeState | null;
  status: SubscriptionState;
  ends_at: string | null;
  trial: boolean;
  setup_status: SetupStatus | null;
  setup_contact: string;
};
export type PlatformPage = {
  orgs: PlatformOrg[];
  more: boolean;
  summary: { total: number; upgraded: number; pending: number; assistance: number };
};
export type Command = Record<string, unknown>;
export type Result = {
  org?: number;
  project?: number;
  token?: string;
  offer?: OwnerOffer;
  id?: number;
};
