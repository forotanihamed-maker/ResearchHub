"use client";
import { useState } from "react";
import { Plus, Trash2 } from "lucide-react";
import {
  colors,
  industries,
  paymentNames,
  plans,
  preset,
  type OrganizationDraft,
  type Terms,
  type Plan,
} from "../model";
import { n, options, Palette } from "./common";
import { StageEditor } from "./Workflows";

export const emptyDraft: OrganizationDraft = {
  name: "",
  contact: "",
  color: colors[0],
  industry: "عمومی",
  logo: "",
  owner_email: "",
  owner_name: "",
  owner_phone: "",
  notes: "",
  plan: "start",
  capacity: null,
  terms: {
    months: 12,
    start: null,
    price: 0,
    discount: 0,
    payment: "unpaid",
    service: false,
    trial: false,
  },
  templates: [],
  units: [],
};
type Fields = { draft: OrganizationDraft; patch: (v: Partial<OrganizationDraft>) => void };

export function IdentityFields({ draft: d, patch }: Fields) {
  const [error, fail] = useState("");
  async function logo(file?: File) {
    if (!file) return;
    if (!["image/png", "image/jpeg"].includes(file.type) || file.size > 50000) {
      fail("تصویر PNG یا JPG تا ۵۰ کیلوبایت انتخاب کنید.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      patch({ logo: String(reader.result) });
      fail("");
    };
    reader.onerror = () => fail("تصویر خوانده نشد.");
    reader.readAsDataURL(file);
  }
  return (
    <>
      <div className="two">
        <label>
          نام سازمان
          <input
            value={d.name}
            required
            maxLength={90}
            onChange={(e) => patch({ name: e.target.value })}
            placeholder="مثلاً آرمان سازه"
          />
        </label>
        <label>
          حوزهٔ فعالیت
          <select
            value={d.industry}
            onChange={(e) => patch({ industry: e.target.value as OrganizationDraft["industry"] })}
          >
            {Object.keys(industries).map((label) => (
              <option key={label}>{label}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        راه تماس عمومی شرکت (اختیاری)
        <input
          value={d.contact}
          onChange={(e) => patch({ contact: e.target.value })}
          maxLength={160}
          dir="auto"
          placeholder="تلفن یا ایمیل قابل نمایش به مشتریان"
        />
      </label>
      <fieldset>
        <legend>رنگ سازمان</legend>
        <Palette choices={colors} value={d.color} set={(color) => patch({ color })} />
      </fieldset>
      <div className="row">
        {d.logo && (
          <span className="org-logo">
            <span style={{ backgroundImage: "url(" + d.logo + ")" }} />
          </span>
        )}
        <label className="secondary">
          انتخاب لوگو (اختیاری)
          <input
            type="file"
            className="sr-only"
            accept="image/png,image/jpeg"
            onChange={(e) => void logo(e.target.files?.[0])}
          />
        </label>
        {d.logo && (
          <button type="button" className="plain" onClick={() => patch({ logo: "" })}>
            حذف لوگو
          </button>
        )}
        {error && <small role="alert">{error}</small>}
      </div>
      <label>
        یادداشت خصوصی مدیر سامانه
        <textarea
          rows={2}
          maxLength={1500}
          value={d.notes}
          onChange={(e) => patch({ notes: e.target.value })}
        />
      </label>
    </>
  );
}
export function ContractFields({
  draft: d,
  patch,
  mode,
}: { mode: "new" | "renew" | "contract" } & Fields) {
  const t = d.terms;
  const set = (next: Partial<Terms>) => patch({ terms: { ...t, ...next } });
  const defaultCapacity = plans[d.plan].seats;
  return (
    <>
      <div className="two">
        <label>
          طرح اشتراک
          <select
            value={d.plan}
            onChange={(e) => patch({ plan: e.target.value as Plan, capacity: null })}
          >
            {(Object.keys(plans) as Plan[]).map((k) => (
              <option value={k} key={k}>
                {plans[k].name}
              </option>
            ))}
          </select>
        </label>
        <label>
          ظرفیت سفارشی
          <input
            type="number"
            min={1}
            max={100000}
            placeholder={defaultCapacity ? n(defaultCapacity) + " نفر" : "نامحدود"}
            value={d.capacity ?? ""}
            onChange={(e) => patch({ capacity: e.target.value ? Number(e.target.value) : null })}
          />
        </label>
      </div>
      <small>
        برای استفاده از ظرفیت پایهٔ طرح، فیلد ظرفیت را خالی بگذارید. مالک یک جایگاه می‌گیرد.
      </small>
      <div className="two">
        <label>
          مدت (ماه)
          <input
            type="number"
            min={1}
            max={120}
            required
            value={t.months || ""}
            onChange={(e) => set({ months: Number(e.target.value) })}
          />
        </label>
        {mode !== "renew" && (
          <label>
            تاریخ شروع قراردادی (اختیاری)
            <input
              type="date"
              min="2000-01-01"
              max="2199-12-31"
              value={t.start ?? ""}
              onChange={(e) => set({ start: e.target.value || null })}
            />
          </label>
        )}
      </div>
      <div className="notice">
        {mode === "renew"
          ? "مدت جدید به باقیماندهٔ اشتراک افزوده می‌شود. برای اشتراک منقضی، تمدید از امروز است."
          : mode === "contract"
            ? "قرارداد فعلی جایگزین می‌شود. تاریخ خالی یعنی شروع از همین امروز."
            : "اگر تاریخ را خالی بگذارید، مدت اشتراک از پذیرش دعوت مالک محاسبه می‌شود."}
      </div>
      <div className="two">
        <label>
          مبلغ قرارداد (تومان)
          <input
            type="number"
            min={0}
            max={999999999999}
            value={t.price || ""}
            placeholder="۰"
            onChange={(e) => set({ price: Number(e.target.value) })}
          />
        </label>
        <label>
          تخفیف (درصد)
          <input
            type="number"
            min={0}
            max={100}
            value={t.discount || ""}
            placeholder="۰"
            onChange={(e) => set({ discount: Number(e.target.value) })}
          />
        </label>
      </div>
      <label>
        وضعیت پرداخت
        <select
          value={t.payment}
          onChange={(e) => set({ payment: e.target.value as Terms["payment"] })}
        >
          {options(paymentNames)}
        </select>
      </label>
      <div className="between">
        <b>مبلغ پس از تخفیف</b>
        <b>{n(Math.round((t.price * (100 - t.discount)) / 100))} تومان</b>
      </div>
      <small>وضعیت مالی فقط ثبت می‌شود. پرداختی از این پنل انجام نمی‌شود.</small>
      <div className="row">
        <label className="checkbox">
          <input
            type="checkbox"
            checked={t.service}
            onChange={(e) => set({ service: e.target.checked })}
          />
          خدمات راه‌اندازی اختصاصی
        </label>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={t.trial}
            onChange={(e) => set({ trial: e.target.checked })}
          />
          اشتراک آزمایشی
        </label>
      </div>
    </>
  );
}

export function PreparationFields({
  draft: d,
  patch,
  extra = false,
}: Fields & { extra?: boolean }) {
  const [base, choose] = useState(d.industry);
  const change = (i: number, v: Partial<OrganizationDraft["templates"][number]>) =>
    patch({ templates: d.templates.map((f, j) => (j === i ? { ...f, ...v } : f)) });
  return (
    <div className="stack">
      <div className="stack thin">
        <label>
          واحدهای سازمانی (هر واحد در یک سطر)
          <textarea
            rows={4}
            placeholder={"طراحی\nاجرا\nمالی"}
            value={d.units.join("\n")}
            onChange={(e) => patch({ units: e.target.value.split("\n") })}
          />
        </label>
        <small>خطوط خالی نادیده گرفته می‌شوند.</small>
      </div>
      <div className="between">
        <h3>فرایندهای کاری</h3>
        <span className="tag">{n(d.templates.length)} الگو</span>
      </div>
      <small>
        {extra
          ? "فقط تعریف‌های جدید اضافه می‌شوند. داده‌های قبلی شرکت تغییری نمی‌کنند."
          : "اگر الگویی اضافه نکنی، فرایند عمومی و الگوی حوزهٔ فعالیت ساخته می‌شوند. با افزودن الگو فقط فرایندهای انتخاب‌شده تحویل می‌شوند."}
      </small>
      <div className="row">
        <label className="grow">
          شروع از الگو
          <select
            value={base}
            onChange={(e) => choose(e.target.value as OrganizationDraft["industry"])}
          >
            {Object.keys(industries).map((k) => (
              <option key={k}>{k}</option>
            ))}
          </select>
        </label>
        <button
          type="button"
          className="secondary"
          disabled={d.templates.length >= 20}
          onClick={() =>
            patch({ templates: [...d.templates, { name: base, stages: preset(base) }] })
          }
        >
          <Plus size={16} />
          افزودن فرایند
        </button>
      </div>
      {d.templates.map((flow, i) => (
        <section key={i} className="stack line">
          <div className="between">
            <label className="grow">
              نام فرایند {n(i + 1)}
              <input
                required
                maxLength={90}
                value={flow.name}
                onChange={(e) => change(i, { name: e.target.value })}
              />
            </label>
            <button
              type="button"
              className="plain"
              onClick={() => patch({ templates: d.templates.filter((_, j) => i !== j) })}
            >
              <Trash2 size={16} />
              حذف فرایند
            </button>
          </div>
          <StageEditor steps={flow.stages} set={(stages) => change(i, { stages })} />
        </section>
      ))}
    </div>
  );
}
export function OwnerFields({ draft: d, patch }: Fields) {
  return (
    <>
      <div className="two">
        <label>
          نام و نام خانوادگی مالک
          <input
            required
            minLength={2}
            maxLength={90}
            value={d.owner_name}
            onChange={(e) => patch({ owner_name: e.target.value })}
          />
        </label>
        <label>
          موبایل (اختیاری)
          <input
            type="tel"
            dir="ltr"
            maxLength={40}
            value={d.owner_phone}
            onChange={(e) => patch({ owner_phone: e.target.value })}
          />
        </label>
      </div>
      <label>
        ایمیل مالک
        <input
          type="email"
          required
          maxLength={255}
          value={d.owner_email}
          dir="ltr"
          placeholder="owner@company.ir"
          onChange={(e) => patch({ owner_email: e.target.value })}
        />
      </label>
      <small>فقط حساب همین ایمیل می‌تواند دعوت را بپذیرد. رمز عبور را خود مالک تعیین می‌کند.</small>
    </>
  );
}
