"use client";
import { useState } from "react";
import { Building2, Copy, Check, Plus, Pencil, UserPlus, Trash2 } from "lucide-react";
import {
  colors,
  industries,
  plans,
  setupLabels,
  roles,
  type Member,
  type Org,
  type Person,
  type Role,
} from "../model";
import {
  Alert,
  Dialog,
  Empty,
  Palette,
  Submit,
  day,
  n,
  options,
  useWork,
  values,
  type Send,
} from "./common";

export function Identity({ org, send, busy }: { org?: Org; send: Send; busy: boolean }) {
  const [assisted, setAssisted] = useState(false);
  const [color, tint] = useState(org?.color ?? colors[0]);
  const [logo, image] = useState(org?.logo ?? "");
  const [issue, problem] = useState("");
  const days = ["شنبه", "یکشنبه", "دوشنبه", "سه‌شنبه", "چهارشنبه", "پنجشنبه", "جمعه"];
  async function upload(file?: File) {
    if (!file) return;
    if (!["image/jpeg", "image/png"].includes(file.type) || file.size > 50000) {
      problem("یک تصویر PNG یا JPG کوچک‌تر از ۵۰ کیلوبایت انتخاب کنید.");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      image(String(reader.result));
      problem("");
    };
    reader.readAsDataURL(file);
  }
  return (
    <form
      className="stack"
      onSubmit={(e) => {
        const days = new FormData(e.currentTarget).getAll("days").map(Number);
        const c = values(e);
        if (!days.length) {
          problem("حداقل یک روز کاری انتخاب کنید.");
          return;
        }
        void send({ ...c, action: org ? "identity" : "createOrg", color, logo, days });
      }}
    >
      <div className="row">
        <span className="org-logo" style={{ backgroundColor: color }}>
          {logo ? <span style={{ backgroundImage: "url(" + logo + ")" }} /> : <Building2 />}
        </span>
        <label className="secondary">
          انتخاب لوگو
          <input
            className="sr-only"
            type="file"
            accept="image/png,image/jpeg"
            onChange={(e) => upload(e.target.files?.[0])}
          />
        </label>
        {logo && (
          <button type="button" className="plain" onClick={() => image("")}>
            حذف لوگو
          </button>
        )}
        <small>PNG یا JPG تا ۵۰ کیلوبایت</small>
      </div>
      <div className="two">
        <label>
          نام سازمان
          <input
            name="name"
            defaultValue={org?.name}
            maxLength={90}
            required
            placeholder="نام شرکت شما"
          />
        </label>
        <label>
          زمینهٔ فعالیت
          <select name="industry" defaultValue={org?.industry}>
            {Object.keys(industries).map((i) => (
              <option key={i}>{i}</option>
            ))}
          </select>
        </label>
      </div>
      <label>
        راه ارتباطی با شرکت <small>اختیاری، برای نمایش در پرتال مشتری</small>
        <input
          name="contact"
          defaultValue={org?.contact}
          maxLength={160}
          placeholder="تلفن یا ایمیل"
        />
      </label>
      <fieldset>
        <legend>روزهای کاری</legend>
        <div className="row">
          {days.map((d, i) => (
            <label key={i} className="chip-check">
              <input
                type="checkbox"
                name="days"
                defaultChecked={(org?.days ?? [0, 1, 2, 3, 4]).includes(i)}
                value={i}
              />
              {d}
            </label>
          ))}
        </div>
      </fieldset>
      <fieldset>
        <legend>رنگ سازمان</legend>
        <Palette value={color} set={tint} choices={colors} />
      </fieldset>
      {!org && (
        <p className="muted">
          برای شروع، الگوی عمومی و الگوی متناسب با حوزهٔ فعالیتتان ساخته می‌شود. طرح رایگان سه
          جایگاه برای اعضای داخلی دارد.
        </p>
      )}
      {!org && (
        <section className="step-box">
          <b>راه‌اندازی فضای کار</b>
          <label className="checkbox">
            <input
              type="radio"
              name="service"
              checked={!assisted}
              onChange={() => setAssisted(false)}
            />
            خودم شروع می‌کنم · رایگان
          </label>
          <label className="checkbox">
            <input
              type="radio"
              name="service"
              checked={assisted}
              onChange={() => setAssisted(true)}
            />
            راه‌اندازی اختصاصی با هزینهٔ جداگانه
          </label>
          {assisted && (
            <>
              <label>
                شماره تماس یا ایمیل برای هماهنگی
                <input name="setup_contact" required minLength={3} maxLength={160} dir="auto" />
              </label>
              <small>
                درخواست برای پشتیبانی مدار ثبت می‌شود. قبل از شروع خدمت دربارهٔ هزینه توافق می‌کنید.
                فضای کار از همین حالا در دسترس است.
              </small>
            </>
          )}
        </section>
      )}
      <Alert message={issue} />
      <Submit busy={busy}>{org ? "ذخیره تغییرات" : "ساخت فضای کار"}</Submit>
    </form>
  );
}

function MemberForm({ person, close }: { person?: Member; close: () => void }) {
  const {
    data: { org, units },
    send,
  } = useWork();
  const [role, select] = useState<Role>(person?.role ?? "staff");
  const [url, setUrl] = useState("");
  const [copied, copy] = useState(false);
  const permitted = Object.fromEntries(
    Object.entries(roles).filter(
      ([r]) =>
        r !== "owner" &&
        (r !== "admin" || org.role === "owner") &&
        (!person || (r === "client") === (person.role === "client"))
    )
  );
  return (
    <Dialog close={close} title={person ? person.name : "دعوت به سازمان"}>
      {url ? (
        <div className="stack">
          <p>
            این لینک یک‌بارمصرف را فقط برای صاحب ایمیل بفرستید. اعتبار لینک هفت روز است. ارسال
            خودکار ایمیل فعال نیست.
          </p>
          <input
            readOnly
            dir="ltr"
            value={url}
            aria-label="لینک دعوت"
            onFocus={(e) => e.target.select()}
          />
          <button
            className="primary"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(url);
                copy(true);
              } catch {
                copy(false);
              }
            }}
          >
            {copied ? <Check size={18} /> : <Copy size={18} />}
            {copied ? "کپی شد" : "کپی لینک"}
          </button>
          <button className="secondary" onClick={close}>
            بستن
          </button>
        </div>
      ) : (
        <form
          className="stack"
          onSubmit={async (e) => {
            const c = values(e);
            const result = await send({
              ...c,
              action: person ? "member" : "invite",
              role,
              id: person?.id,
              unit_id: c.unit ? Number(c.unit) : null,
              active: c.active !== "off",
            });
            if (result?.token) setUrl(location.origin + "/workspace#join=" + result.token);
            else if (result) close();
          }}
        >
          {!person && (
            <label>
              ایمیل عضو
              <input type="email" name="email" dir="ltr" required />
            </label>
          )}
          <label>
            نقش
            <select value={role} onChange={(e) => select(e.target.value as Role)}>
              {options(permitted)}
            </select>
          </label>
          {role !== "client" ? (
            <label>
              واحد سازمانی
              <select name="unit" defaultValue={person?.unit_id ?? ""}>
                <option value="">بدون واحد</option>
                {units.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            </label>
          ) : (
            <p className="muted">
              مشتری پس از عضویت فقط به پروژه‌هایی دسترسی دارد که مدیر به او اختصاص می‌دهد.
            </p>
          )}
          {person && (
            <label>
              وضعیت دسترسی
              <select name="active" defaultValue={person.active ? "on" : "off"}>
                <option value="on">فعال</option>
                <option value="off">تعلیق دسترسی</option>
              </select>
            </label>
          )}
          <Submit>{person ? "ثبت تغییر" : "ساخت لینک دعوت"}</Submit>
        </form>
      )}
    </Dialog>
  );
}
export function People() {
  const {
    data: { members, units, org, invites },
    send,
    clear,
  } = useWork();
  const [member, open] = useState<Member | "new" | null>(null);
  const [unit, edit] = useState<Person | null>(null);
  const editable = (r: Role) => r !== "owner" && (r !== "admin" || org.role === "owner");
  return (
    <div className="layout-side">
      <section className="panel">
        <div className="between">
          <h2>
            اعضای سازمان <small>{n(members.length)}</small>
          </h2>
          <button
            className="primary"
            onClick={() => {
              clear();
              open("new");
            }}
          >
            <UserPlus size={17} />
            دعوت عضو
          </button>
        </div>
        {members.map((m) => (
          <div className="line between" key={m.id}>
            <div className="row">
              <span className="avatar">{m.name[0]}</span>
              <div>
                <b>{m.name}</b>
                <small className="block" dir="ltr">
                  {m.email}
                </small>
              </div>
            </div>
            <div className="row">
              <span>{units.find((u) => u.id === m.unit_id)?.name}</span>
              <span className="tag">{roles[m.role]}</span>
              {!m.active && <small>معلق</small>}
              {editable(m.role) && (
                <button
                  className="icon"
                  aria-label={"ویرایش " + m.name}
                  onClick={() => {
                    clear();
                    open(m);
                  }}
                >
                  <Pencil size={16} />
                </button>
              )}
            </div>
          </div>
        ))}
        {member && (
          <MemberForm
            person={member === "new" ? undefined : member}
            close={() => {
              open(null);
              clear();
            }}
          />
        )}
      </section>
      <aside className="stack">
        <section className="panel">
          <h2>واحدهای سازمانی</h2>
          {units.map((u) => (
            <div className="between line" key={u.id}>
              {u.name}
              <button className="icon" aria-label="ویرایش واحد" onClick={() => edit(u)}>
                <Pencil size={15} />
              </button>
            </div>
          ))}
          <form
            className="row"
            key={unit?.id ?? "new"}
            onSubmit={async (e) => {
              const form = e.currentTarget;
              const c = values(e);
              if (await send({ action: "unit", id: unit?.id, name: c.name })) {
                form.reset();
                edit(null);
              }
            }}
          >
            <input
              className="grow"
              aria-label="واحد"
              name="name"
              defaultValue={unit?.name}
              required
              maxLength={90}
              placeholder="نام واحد"
            />
            <button className="secondary" aria-label="ثبت واحد">
              {unit ? "ثبت" : <Plus size={17} />}
            </button>
            {unit && (
              <button type="button" className="plain" onClick={() => edit(null)}>
                لغو
              </button>
            )}
          </form>
        </section>
        <section className="panel">
          <h2>دعوت‌های باز</h2>
          {!invites.length && <Empty>دعوت فعالی وجود ندارد.</Empty>}
          {invites.map((i) => (
            <div className="line" key={i.id}>
              <b dir="ltr">{i.email}</b>
              <div className="between">
                <small>
                  {roles[i.role]} · تا {day(i.expires_at)}
                </small>
                {editable(i.role) && (
                  <button
                    className="icon"
                    aria-label="ابطال دعوت"
                    onClick={() => void send({ action: "revoke", id: i.id })}
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </div>
          ))}
        </section>
      </aside>
    </div>
  );
}
export function Subscription() {
  const {
    data: { members, invites, org },
    send,
  } = useWork();
  const plan = org.plan ?? "free";
  const used = members.filter((m) => m.active && m.role !== "client").length;
  const reserved = invites.filter((m) => m.role !== "client").length;
  return (
    <div className="stack">
      <section className="panel">
        <h2>اشتراک {plans[plan].name}</h2>
        <div className="row">
          <span className="tag">
            {(org.capacity ?? plans[plan].seats)
              ? n((org.capacity ?? plans[plan].seats)!) + " جایگاه"
              : "ظرفیت نامحدود"}
          </span>
          {org.starts_at && <small>شروع {day(org.starts_at)}</small>}
          {org.ends_at && <small>پایان {day(org.ends_at)}</small>}
        </div>
        <p>
          {n(used)} عضو داخلی فعال و {n(reserved)} جایگاه رزروشده برای دعوت‌ها. مشتریان از ظرفیت کسر
          نمی‌شوند.
        </p>
        <p className="muted">
          فعال‌سازی طرح پس از هماهنگی با پشتیبانی و تأیید دستی انجام می‌شود. هیچ پرداختی در برنامه
          صورت نمی‌گیرد.
        </p>
        {org.requested && (
          <div className="notice between">
            درخواست طرح {plans[org.requested].name} در انتظار بررسی است.
            <button className="plain" onClick={() => void send({ action: "upgrade", plan: null })}>
              لغو درخواست
            </button>
          </div>
        )}
      </section>
      <section className="panel">
        <h2>اجازهٔ موقت پشتیبانی</h2>
        <small>
          فقط برای افزودن واحد و الگوی تازه. مدیر سامانه به پروژه‌ها و فایل‌ها دسترسی پیدا نمی‌کند.
        </small>
        {org.support_until && (
          <p className="notice">مجاز تا {new Date(org.support_until).toLocaleString("fa-IR")}</p>
        )}
        <button
          className="secondary"
          disabled={org.status !== "active"}
          onClick={() => void send({ action: "grantSupport", allow: !org.support_until })}
        >
          {org.support_until ? "لغو دسترسی پشتیبانی" : "اجازهٔ افزودن واحد و فرایند برای ۲۴ ساعت"}
        </button>
      </section>
      <section className="panel">
        <h2>راه‌اندازی اختصاصی</h2>
        {org.setup_status ? (
          <div className="between">
            <span className="tag">{setupLabels[org.setup_status]}</span>
            <bdi>{org.setup_contact}</bdi>
          </div>
        ) : (
          <form
            className="stack"
            onSubmit={(e) => {
              const { contact } = values(e);
              void send({ action: "setup", contact });
            }}
          >
            <p>
              برای تنظیم فرایندها و آموزش تیم به همراهی نیاز دارید؟ هزینهٔ این خدمت جداگانه و پس از
              توافق تعیین می‌شود.
            </p>
            <label>
              شماره تماس یا ایمیل برای پشتیبانی مدار
              <input name="contact" required minLength={3} maxLength={160} dir="auto" />
            </label>
            <Submit>درخواست راه‌اندازی</Submit>
          </form>
        )}
      </section>
      <div className="tiles">
        {(Object.keys(plans) as (keyof typeof plans)[]).map((id, index) => (
          <section className="panel" key={id}>
            <h2>{plans[id].name}</h2>
            <p>
              {id === plan && org.capacity
                ? n(org.capacity) + " جایگاه سفارشی"
                : plans[id].seats
                  ? n(plans[id].seats!) + " جایگاه"
                  : "ظرفیت نامحدود"}
            </p>
            {id === plan ? (
              <span className="tag">طرح فعلی</span>
            ) : (
              index > Object.keys(plans).indexOf(plan) &&
              !org.requested && (
                <button
                  className="secondary"
                  onClick={() => void send({ action: "upgrade", plan: id })}
                >
                  درخواست ارتقا
                </button>
              )
            )}
          </section>
        ))}
      </div>
    </div>
  );
}
