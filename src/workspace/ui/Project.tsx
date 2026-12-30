"use client";
import { useState } from "react";
import {
  ArrowRight,
  SlidersHorizontal,
  Paperclip,
  Trash2,
  Download,
  Send,
  Lock,
  CalendarDays,
  ClipboardCheck,
} from "lucide-react";
import { modes, phaseLabels, type Project, type Portal } from "../model";
import { Empty, Progress, Submit, day, n, pct, time, useWork, values } from "./common";
import { ProjectForm } from "./Workflows";
import { Tasks } from "./Tasks";

type TeamView = Project | Portal;
function Conversation({ p }: { p: TeamView }) {
  const { send, data, busy } = useWork();
  const [shared, choose] = useState(p.client);
  return (
    <section className="panel">
      <div className="between">
        <h2>گفت‌وگو</h2>
        {!p.client && (
          <div className="switch">
            <button aria-pressed={!shared} onClick={() => choose(false)}>
              داخلی
            </button>
            <button aria-pressed={shared} onClick={() => choose(true)}>
              مشتری
            </button>
          </div>
        )}
      </div>
      <p className="muted">
        {shared
          ? "این گفتگو برای تیم و همهٔ مشتریان این پروژه قابل مشاهده است."
          : "گفتگوی خصوصی تیم پروژه"}
      </p>
      {(p.client || p.manage || !shared) && (
        <form
          className="row"
          key={String(shared)}
          onSubmit={async (e) => {
            const form = e.currentTarget;
            const v = values(e);
            if (await send({ action: "message", body: v.body, shared })) form.reset();
          }}
        >
          <input
            name="body"
            placeholder={shared ? "پیام برای گفتگو با مشتری…" : "پیام داخلی…"}
            className="grow"
            aria-label="پیام"
            required
            maxLength={2500}
          />
          <button className="primary" disabled={busy} aria-label="ارسال">
            <Send size={17} />
          </button>
        </form>
      )}
      {p.messages
        .filter((m) => m.shared === shared)
        .map((m) => (
          <div className="line" key={m.id}>
            <div className="between">
              <b>{m.name}</b>
              <small>{time(m.created_at)}</small>
            </div>
            <p className="copy">{m.body}</p>
          </div>
        ))}
      {!p.messages.some((m) => m.shared === shared) && <Empty>پیامی ثبت نشده است.</Empty>}
      {!p.client && !p.manage && shared && (
        <small>فقط مالک و مدیران سازمان می‌توانند به مشتری پیام بدهند.</small>
      )}
      {p.client && data.org.contact && <p>راه ارتباطی دیگر · {data.org.contact}</p>}
    </section>
  );
}
function Files({ p }: { p: TeamView }) {
  const { data, send, busy } = useWork();
  if (p.client && !p.share_files) return null;
  return (
    <section className="panel">
      <h2>{p.client ? "فایل‌های تحویلی" : "فایل‌ها"}</h2>
      {!p.client && (
        <>
          <small>
            فایل‌ها ابتدا فقط در اختیار تیم هستند. انتشار برای مشتری به فعال بودن نمایش فایل‌ها در
            تنظیمات و انتشار خود فایل نیاز دارد.
          </small>
          <form
            className="row"
            onSubmit={async (e) => {
              e.preventDefault();
              const f = e.currentTarget;
              const file = new FormData(f).get("file");
              if (await send({ action: "upload", file, shared: false })) f.reset();
            }}
          >
            <label className="grow">
              تا ۴ مگابایت · PDF، Word، ZIP، PNG یا JPEG
              <input
                required
                type="file"
                name="file"
                accept=".doc,.docx,.pdf,.zip,.png,.jpg,.jpeg"
              />
            </label>
            <button className="secondary" disabled={busy}>
              <Paperclip size={16} />
              بارگذاری
            </button>
          </form>
          {!p.share_files && p.manage && (
            <p className="notice">نمایش فایل‌ها در پرتال مشتری خاموش است.</p>
          )}
        </>
      )}
      {!p.files.length && <Empty>فایلی ثبت نشده است.</Empty>}
      {p.files.map((f) => (
        <div className="line between" key={f.id}>
          <a
            className="plain"
            download
            href={"/api/work?org=" + data.org.id + "&project=" + p.id + "&file=" + f.id}
          >
            <Download size={15} />
            <bdi>{f.name}</bdi>
            <small>{n(Math.ceil(f.size / 1024))} کیلوبایت</small>
          </a>
          {!p.client && (
            <div className="row">
              {p.manage && (
                <button
                  className="secondary small"
                  disabled={busy}
                  onClick={() => void send({ action: "publish", id: f.id, shared: !f.shared })}
                >
                  {f.shared ? "توقف انتشار" : "انتشار برای مشتری"}
                </button>
              )}
              {(f.author === data.user.id || p.manage) && (
                <button
                  className="icon"
                  aria-label="حذف فایل"
                  onClick={() => {
                    if (confirm("فایل به‌طور کامل حذف شود؟"))
                      void send({ action: "deleteFile", id: f.id });
                  }}
                >
                  <Trash2 size={16} />
                </button>
              )}
            </div>
          )}
        </div>
      ))}
    </section>
  );
}
function Reports({ p }: { p: TeamView }) {
  const { data, send } = useWork();
  const reviewed = p.reviews.some(
    (r) => r.account_id === data.user.id && r.report_time === p.reported_at
  );
  const [response, answer] = useState("yes");
  return (
    <section className="panel">
      <h2>{p.client ? "گزارش شرکت" : "انتشار گزارش پیشرفت"}</h2>
      {p.reported_at ? (
        <div className="notice">
          <div className="between">
            <b>پیشرفت تأییدشده · {pct(p.reported)}</b>
            <small>{time(p.reported_at)}</small>
          </div>
          <Progress value={p.reported} />
        </div>
      ) : (
        <p className="muted">هنوز گزارشی برای این پروژه منتشر نشده است.</p>
      )}
      {!p.client && p.manage && !p.closed && (
        <>
          <p className="muted">
            برآورد فعلی {pct(p.calculated)} است. برای اصلاح دستی دلیل بنویسید. هر ثبت، گزارش تازه‌ای
            ایجاد می‌کند.{" "}
            {p.share_progress
              ? "مشتری آخرین گزارش را می‌بیند."
              : "نمایش گزارش برای مشتری در تنظیمات خاموش است."}
          </p>
          <form
            className="stack"
            key={p.revision}
            onSubmit={async (e) => {
              const v = values(e);
              await send({ action: "report", percent: Number(v.percent), reason: v.reason });
            }}
          >
            <label>
              پیشرفت تأییدشده از ۰ تا ۱۰۰
              <input
                type="number"
                name="percent"
                required
                min={0}
                max={100}
                step="0.01"
                defaultValue={p.mode === "manual" ? (p.reported ?? "") : (p.calculated ?? "")}
              />
            </label>
            <label>
              یادداشت داخلی مدیر
              <input
                name="reason"
                maxLength={500}
                placeholder="برای تغییر برآورد یا ثبت بدون برآورد الزامی است"
              />
            </label>
            <Submit>ثبت گزارش</Submit>
          </form>
        </>
      )}
      {p.client && p.reported_at && !reviewed && (
        <form
          className="stack"
          onSubmit={async (e) => {
            const c = values(e);
            await send({ action: "feedback", accepted: response === "yes", comment: c.comment });
          }}
        >
          <label>
            نظر شما دربارهٔ تحویل
            <select value={response} onChange={(e) => answer(e.target.value)}>
              <option value="yes">تأیید گزارش</option>
              <option value="no">درخواست تغییر</option>
            </select>
          </label>
          <label>
            توضیحات
            <textarea required={response === "no"} name="comment" maxLength={1000} />
          </label>
          <small>برای هر گزارش می‌توانید یک نظر نهایی ثبت کنید.</small>
          <Submit>ثبت نظر</Submit>
        </form>
      )}
      {p.reviews.map((r, i) => (
        <div className="line" key={i}>
          <div className="between">
            <b>
              {r.name} · {r.accepted ? "تأیید گزارش" : "درخواست تغییر"}
            </b>
            <small>{time(r.created_at)}</small>
          </div>
          <p>{r.comment}</p>
          <small>برای گزارش {time(r.report_time)}</small>
        </div>
      ))}
    </section>
  );
}
function Phases({ p }: { p: TeamView }) {
  const { send, busy } = useWork();
  if (!p.stages) return null;
  return (
    <div className="steps">
      {p.stages.map((s, i) => {
        const label = (
          <>
            <i style={{ background: s.color }} className="indicator" />
            {s.name}
            {p.stage === i && <small>{phaseLabels[s.phase]}</small>}
          </>
        );
        const active = i === p.stage ? "selected" : "";
        return !p.client && p.manage && !p.closed ? (
          <button
            key={i}
            type="button"
            className={active}
            disabled={busy || p.stage === i}
            onClick={() => void send({ action: "stage", stage: i })}
          >
            {label}
          </button>
        ) : (
          <span className={active} key={i}>
            {label}
          </span>
        );
      })}
    </div>
  );
}
function History({ p }: { p: Project }) {
  return (
    <section className="panel">
      <h2>تاریخچهٔ پیشرفت</h2>
      <small>۱۰۰ رویداد اخیر · اعداد تغییر برآورد محاسبه‌شده را نشان می‌دهند.</small>
      {p.history.map((h) => (
        <div key={h.id} className="line between">
          <div>
            <b>{h.event}</b>
            <small className="block">
              {h.name} · {time(h.created_at)}
            </small>
          </div>
          {h.before_value !== h.after_value && (
            <span className="tag">
              {pct(h.before_value)} به {pct(h.after_value)}
            </span>
          )}
        </div>
      ))}
    </section>
  );
}
export function ProjectPage({ p }: { p: TeamView }) {
  const { go, data, clear, send, busy } = useWork();
  const [edit, settings] = useState(false);
  const [tab, select] = useState("وظایف");
  const manage = !p.client && p.manage;
  return (
    <div className="stack">
      <div className="between">
        <button className="plain" onClick={() => go("projects")}>
          <ArrowRight size={17} />
          همهٔ پروژه‌ها
        </button>
        {manage && (
          <div className="row">
            {!p.closed && (
              <button
                className="secondary"
                onClick={() => {
                  settings(true);
                  clear();
                }}
              >
                <SlidersHorizontal size={16} />
                تنظیمات و اعضا
              </button>
            )}
            <button
              className="secondary"
              disabled={busy}
              onClick={() => {
                if (confirm(p.closed ? "پروژه دوباره باز شود؟" : "پروژه به‌صورت نهایی بسته شود؟"))
                  void send({ action: "close", closed: !p.closed });
              }}
            >
              {p.closed ? "بازگشایی" : "بستن پروژه"}
            </button>
          </div>
        )}
      </div>
      <section className="panel project-head">
        <div className="between">
          <div className="stack thin">
            <div className="row">
              <h1>{p.name}</h1>
              <span className="tag">
                {p.closed ? "بسته" : p.client ? "پرتال مشتری" : "پروژه خصوصی"}
              </span>
            </div>
            {!p.client && <p className="copy">{p.description}</p>}
            <div className="row">
              {p.deadline && (
                <small className="row">
                  <CalendarDays size={16} />
                  {day(p.deadline)}
                </small>
              )}
              {!p.client && (
                <>
                  <small>{p.approval ? "پیش‌فرض با تأیید" : "پیش‌فرض بدون تأیید"}</small>
                </>
              )}
            </div>
          </div>
          {!p.client && (
            <div className="score">
              <div className="between">
                <span>{p.mode === "manual" ? "گزارش دستی" : "پیشرفت " + modes[p.mode]}</span>
                <b>{pct(p.mode === "manual" ? p.reported : p.calculated)}</b>
              </div>
              <Progress value={p.mode === "manual" ? p.reported : p.calculated} />
              <small>
                {p.mode === "manual"
                  ? "برآورد وزنی " + pct(p.calculated)
                  : "گزارش تأییدشده " + pct(p.reported)}{" "}
                · {n(p.tasks.filter((t) => t.status === "done").length)} وظیفهٔ کامل
              </small>
            </div>
          )}
        </div>
        <Phases p={p} />
        {!p.client && (
          <div className="stack thin line">
            <small>اعضای پروژه و مسئولیت‌ها</small>
            <div className="row">
              {p.team.map((id) => {
                const member = data.members.find((m) => m.id === id);
                const duty = p.duties[id];
                if (!member) return null;
                return (
                  <div key={id} className="stack thin">
                    <span className={"tag " + (id === data.user.id ? "done" : "")}>
                      {member.name}
                      {id === data.user.id ? " (شما)" : ""}
                      {member.role === "client" ? " · مشتری" : duty ? " · " + duty.title : ""}
                    </span>
                    {duty?.responsibility && <small className="copy">{duty.responsibility}</small>}
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </section>
      {p.client ? (
        <div className="two top">
          <div className="stack">
            {p.reported !== undefined ? (
              <Reports p={p} />
            ) : (
              <section className="panel">
                <h2>
                  <Lock size={17} />
                  گزارش خصوصی است
                </h2>
                <p>در صورت انتشار گزارش، آن را اینجا می‌بینید.</p>
              </section>
            )}
            <Files p={p} />
          </div>
          <Conversation p={p} />
        </div>
      ) : (
        <>
          <nav className="tabs">
            {["وظایف", "گزارش و بازخورد", "گفت‌وگو", "فایل‌ها", "تاریخچه"].map((t) => (
              <button key={t} onClick={() => select(t)} aria-pressed={tab === t}>
                {t}
                {t === "وظایف" && p.review_count > 0 ? (
                  <span className="tag review">
                    <ClipboardCheck size={14} />
                    {n(p.review_count)}
                  </span>
                ) : null}
              </button>
            ))}
          </nav>
          {tab === "وظایف" ? (
            <Tasks p={p} />
          ) : tab === "گزارش و بازخورد" ? (
            <Reports p={p} />
          ) : tab === "گفت‌وگو" ? (
            <Conversation p={p} />
          ) : tab === "فایل‌ها" ? (
            <Files p={p} />
          ) : (
            <History p={p} />
          )}
          {edit && (
            <ProjectForm
              project={p}
              close={() => {
                settings(false);
                clear();
              }}
            />
          )}
        </>
      )}
    </div>
  );
}
