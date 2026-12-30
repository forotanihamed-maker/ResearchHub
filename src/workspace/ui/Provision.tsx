"use client";
import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ArrowLeft, Copy, Check } from "lucide-react";
import {
  intakeNames,
  plans,
  statusNames,
  paymentNames,
  type AdminDetails,
  type OrganizationDraft,
  type Command,
  type ProvisionResult,
} from "../model";
import { Alert, Dialog, day, n, Submit, time } from "./common";
import {
  emptyDraft,
  IdentityFields,
  ContractFields,
  PreparationFields,
  OwnerFields,
} from "./ProvisionFields";
import { operatorRequest } from "./operatorRequest";

const events: Record<string, string> = {
  create: "ساخت سازمان",
  edit: "ویرایش پیش‌نویس",
  issue: "صدور دعوت مالک",
  accept: "پذیرش مالکیت",
  revoke: "ابطال دعوت",
  allow: "مجوز ۲۴ ساعته",
  disallow: "لغو مجوز",
  suspend: "تعلیق",
  resume: "رفع تعلیق",
  configure: "افزودن واحد یا فرایند",
  contract: "ثبت قرارداد",
  renew: "تمدید",
  note: "به‌روزرسانی یادداشت",
  approve: "ارتقای طرح",
  decline: "رد ارتقا",
  start: "شروع خدمات",
  complete: "اتمام خدمات",
};
type Props = { id: number | null; close: () => void; refresh: () => void };
type View =
  | "details"
  | "edit"
  | "contract"
  | "renew"
  | "configure"
  | "note"
  | "revoke"
  | "issue"
  | "suspend"
  | "resume";
const captions = {
  details: "پروندهٔ سازمان",
  edit: "آماده‌سازی سازمان",
  contract: "تغییر قرارداد",
  renew: "تمدید اشتراک",
  configure: "افزودن واحد و فرایند",
  note: "ویرایش یادداشت داخلی",
  revoke: "ابطال دعوت",
  issue: "صدور لینک مالک",
  suspend: "تعلیق سازمان",
  resume: "رفع تعلیق",
};
export function Provision({ id, close, refresh }: Props) {
  const query = useQuery({
    queryKey: ["platform-detail", id],
    queryFn: () => operatorRequest<AdminDetails>("?detail=" + id),
    enabled: id !== null,
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  if (id !== null && !query.data)
    return (
      <Dialog title="پروندهٔ سازمان" close={close}>
        {query.isError || query.data === null ? (
          <>
            <Alert message={query.error?.message ?? "دوباره وارد پنل شوید."} />
            <button className="secondary" onClick={() => void query.refetch()}>
              تلاش دوباره
            </button>
          </>
        ) : (
          <p role="status">در حال دریافت پرونده…</p>
        )}
      </Dialog>
    );
  return <Intake initial={query.data ?? undefined} close={close} refresh={refresh} />;
}
function Intake({
  initial: a,
  close,
  refresh,
}: {
  initial?: AdminDetails;
  close: () => void;
  refresh: () => void;
}) {
  const [view, show] = useState<View>(a ? "details" : "edit");
  const [step, go] = useState(0);
  const [requestId] = useState(() => crypto.randomUUID());
  const [draft, setDraft] = useState<OrganizationDraft>(() =>
    a ? { ...a, terms: a.terms ?? emptyDraft.terms } : emptyDraft
  );
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [issued, setIssued] = useState<ProvisionResult | null>(null);
  const [copied, copy] = useState(false);
  const [prepared, prepare] = useState(false);
  const editable = a?.handoff && a.handoff !== "accepted";
  const patch = (v: Partial<OrganizationDraft>) => setDraft((prev) => ({ ...prev, ...v }));
  const fields = { draft, patch };
  const units = draft.units.map((s) => s.trim()).filter(Boolean);
  const steps = ["سازمان", "اشتراک", "مالک و تحویل"];
  function navigate(next: View) {
    fail("");
    go(0);
    if (a)
      setDraft({
        ...a,
        terms: {
          ...(a.terms ?? emptyDraft.terms),
          ...(next === "contract" || next === "renew" ? { start: null } : {}),
        },
      });
    show(next);
  }
  async function send(action: string, data: Command = {}) {
    if (busy) return;
    wait(true);
    fail("");
    try {
      const result = await operatorRequest<ProvisionResult>("", {
        ...data,
        action,
        org: a?.id,
        revision: a?.revision,
      });
      if (result?.token) setIssued(result);
      else {
        close();
        refresh();
      }
    } catch (e) {
      fail((e as Error).message);
    } finally {
      wait(false);
    }
  }
  function finish() {
    if (busy) return;
    close();
    if (issued) refresh();
  }
  function save(issue: boolean) {
    const {
      name,
      industry,
      logo,
      contact,
      color,
      notes,
      terms,
      capacity,
      plan,
      owner_email,
      owner_name,
      owner_phone,
      templates,
    } = draft;
    void send(a ? "updateDraft" : "provision", {
      requestId,
      issue,
      name,
      industry,
      color,
      logo,
      contact,
      notes,
      terms,
      capacity,
      plan,
      owner_email,
      owner_name,
      owner_phone,
      templates,
      units,
    });
  }
  const button = (key: View, label: string = captions[key]) => (
    <button type="button" className="secondary small" disabled={busy} onClick={() => navigate(key)}>
      {label}
    </button>
  );
  if (issued?.token) {
    const url = location.origin + "/workspace#owner=" + issued.token;
    return (
      <Dialog title="دعوت‌نامهٔ مالک آماده است" close={finish}>
        <div className="stack">
          <b>
            {draft.name} · <bdi>{draft.owner_email}</bdi>
          </b>
          <p>
            این لینک فقط همین‌جا نمایش داده می‌شود. آن را پس از بررسی هویت، خصوصی به مالک بدهید.
          </p>
          <label>
            لینک فعال‌سازی
            <input dir="ltr" value={url} readOnly onFocus={(e) => e.target.select()} />
          </label>
          <small>یک‌بارمصرف · معتبر تا {time(issued.expires_at!)}</small>
          {["127.0.0.1", "localhost"].includes(location.hostname) && (
            <p className="notice">
              نسخهٔ محلی فقط روی همین دستگاه باز می‌شود. برای آزمایش از پنجرهٔ خصوصی استفاده کنید.
            </p>
          )}
          <Alert message={error} />
          <button
            className="primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                copy(true);
                fail("");
              } catch {
                fail("لینک را از کادر بالا انتخاب و کپی کنید.");
              }
            }}
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}
            {copied ? "کپی شد" : "کپی لینک"}
          </button>
          <button className="plain" onClick={finish}>
            بازگشت به فهرست
          </button>
        </div>
      </Dialog>
    );
  }
  return (
    <Dialog title={!a ? "ایجاد سازمان جدید" : captions[view]} close={finish} error={error}>
      {view === "details" && a && (
        <div className="stack">
          <div className="between">
            <h2>{a.name}</h2>
            <span className="tag">
              {editable && a.handoff ? intakeNames[a.handoff] : statusNames[a.status]}
            </span>
          </div>
          <div className="step-box">
            <b>
              {a.owner_name} · <bdi>{a.owner_email}</bdi>
            </b>
            <small>
              {a.industry}
              {a.owner_phone ? " · " + a.owner_phone : ""}
            </small>
            <b>
              {plans[a.plan].name} ·{" "}
              {(a.capacity ?? plans[a.plan].seats)
                ? n((a.capacity ?? plans[a.plan].seats)!) + " جایگاه"
                : "نامحدود"}
            </b>
            {a.terms && (
              <>
                <span>
                  {n(a.terms.months)} ماه · {a.starts_at ? day(a.starts_at) : "شروع هنگام پذیرش"}
                  {a.ends_at ? " تا " + day(a.ends_at) : ""}
                </span>
                <span>
                  {n(a.terms.price)} تومان · {n(a.terms.discount)}٪ تخفیف ·{" "}
                  {paymentNames[a.terms.payment]}
                </span>
                <small>
                  {a.terms.service ? "همراه خدمات راه‌اندازی" : "بدون خدمات راه‌اندازی"}
                  {a.terms.trial ? " · آزمایشی" : ""}
                </small>
              </>
            )}
            {a.accepted_at && <span>تحویل به مالک در {time(a.accepted_at)}</span>}
            {a.expires_at && <span>انقضای دعوت در {time(a.expires_at)}</span>}
          </div>
          {editable ? (
            <>
              <span>
                {n(a.units.length)} واحد · {n(a.templates.length)} فرایند
              </span>
              <div className="row">
                {button("edit", "ویرایش و آماده‌سازی")}
                {button("issue", a.expires_at ? "صدور لینک جایگزین" : "صدور دعوت مالک")}
                {a.expires_at && button("revoke")}
              </div>
            </>
          ) : (
            <>
              <div className="row">
                {button("renew")}
                {button("contract")}
                {button(a.status === "suspended" ? "resume" : "suspend")}
              </div>
              {a.support_until && a.status === "active" ? (
                <div className="notice">
                  <p>با اجازهٔ مالک تا {time(a.support_until)}</p>
                  {button("configure")}
                </div>
              ) : (
                <small>
                  برای افزودن واحد یا فرایند پس از تحویل، مالک باید از بخش اشتراک اجازه بدهد.
                </small>
              )}
            </>
          )}
          <div className="stack thin line">
            <b>یادداشت داخلی</b>
            <p className="copy">{a.notes || "یادداشتی ثبت نشده است."}</p>
            {!editable && button("note")}
          </div>
          <details>
            <summary>تاریخچهٔ مدیریت و قراردادها</summary>
            {a.events.map((event, i) => (
              <div className="line" key={i}>
                <div className="between">
                  <b>{events[event.action] ?? event.action}</b>
                  <small>{time(event.created_at)}</small>
                </div>
                {event.details && <small>{event.details}</small>}
              </div>
            ))}
          </details>
        </div>
      )}
      {view === "edit" ? (
        <form
          className="stack"
          onSubmit={(e) => {
            e.preventDefault();
            fail("");
            if (step < 2) {
              go(step + 1);
              e.currentTarget.closest("dialog")?.scrollTo(0, 0);
              return;
            }
            save((e.nativeEvent as SubmitEvent).submitter?.getAttribute("value") === "issue");
          }}
        >
          <nav className="intake-steps">
            {steps.map((label, i) => (
              <span key={label} aria-current={step === i ? "step" : undefined}>
                {n(i + 1)}. {label}
              </span>
            ))}
          </nav>
          {step === 0 && <IdentityFields {...fields} />}
          {step === 1 && <ContractFields {...fields} mode="new" />}
          {step === 2 && (
            <>
              <div className="notice">
                {draft.name} · طرح {plans[draft.plan].name} · {n(draft.terms.months)} ماه
              </div>
              <OwnerFields {...fields} />
              <button
                type="button"
                aria-expanded={prepared}
                className="secondary"
                onClick={() => prepare(!prepared)}
              >
                {prepared ? "بستن تنظیمات" : "تنظیم واحدها و فرایندها (اختیاری)"}
              </button>
              {prepared ? (
                <PreparationFields {...fields} />
              ) : (
                <small>
                  {n(units.length)} واحد ·{" "}
                  {draft.templates.length
                    ? n(draft.templates.length) + " فرایند"
                    : "الگوهای پیش‌فرض شرکت"}
                </small>
              )}
              {a?.expires_at && <p className="warn">ذخیرهٔ تغییرات، لینک قبلی را باطل می‌کند.</p>}
            </>
          )}
          <div className="between">
            {step > 0 ? (
              <button
                className="plain"
                type="button"
                onClick={() => {
                  go(step - 1);
                  fail("");
                }}
              >
                قبلی
              </button>
            ) : a ? (
              button("details", "بازگشت")
            ) : (
              <span />
            )}
            {step === 2 ? (
              <div className="row">
                <button disabled={busy} type="submit" className="secondary" value="save">
                  ذخیرهٔ پیش‌نویس
                </button>
                <button disabled={busy} type="submit" className="primary" value="issue">
                  {busy ? "در حال ثبت…" : "ذخیره و صدور دعوت مالک"}
                </button>
              </div>
            ) : (
              <button type="submit" className="primary">
                ادامه <ArrowLeft size={17} />
              </button>
            )}
          </div>
        </form>
      ) : (
        view !== "details" &&
        a && (
          <form
            className="stack"
            onSubmit={(e) => {
              e.preventDefault();
              void send(view, {
                terms: draft.terms,
                capacity: draft.capacity,
                plan: draft.plan,
                templates: draft.templates,
                units,
                notes: draft.notes,
              });
            }}
          >
            <b>
              {a.name} · {a.owner_name}
            </b>
            {(view === "contract" || view === "renew") && (
              <ContractFields {...fields} mode={view} />
            )}
            {view === "note" && (
              <textarea
                aria-label="یادداشت خصوصی"
                value={draft.notes}
                rows={5}
                maxLength={1500}
                onChange={(e) => patch({ notes: e.target.value })}
              />
            )}
            {view === "configure" && <PreparationFields {...fields} extra />}
            {view === "issue" && (
              <p>
                برای <bdi>{a.owner_email}</bdi> یک لینک تازه با اعتبار ۷۲ ساعت صادر می‌شود و لینک
                قبلی از اعتبار می‌افتد.
              </p>
            )}
            {view === "revoke" && <p>پس از ابطال، لینک فعلی قابل استفاده نخواهد بود.</p>}
            {view === "suspend" && (
              <p>همهٔ اعضای این شرکت فقط امکان مشاهده خواهند داشت. داده‌ها حفظ می‌شوند.</p>
            )}
            {view === "resume" && <p>دسترسی شرکت مطابق بازهٔ اعتبار اشتراک برقرار می‌شود.</p>}
            <div className="between">
              {button("details", "انصراف")}
              <Submit busy={busy}>تأیید و ثبت</Submit>
            </div>
          </form>
        )
      )}
    </Dialog>
  );
}
