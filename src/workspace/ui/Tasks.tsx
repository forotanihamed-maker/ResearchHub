"use client";
import { useState } from "react";
import { Pencil, Plus, ClipboardCheck } from "lucide-react";
import { statuses, weights, priorities, type Project, type Task } from "../model";
import { actions, actionLabels, needsReview, type TaskAction } from "../rules";
import { Dialog, Empty, Submit, options, values, n, day, useWork } from "./common";
function TaskForm({ p, t, close }: { p: Project; t?: Task; close: () => void }) {
  const {
    data: { members },
    send,
  } = useWork();
  return (
    <Dialog close={close} title={t ? "ویرایش وظیفه" : "وظیفهٔ جدید"}>
      <form
        className="stack"
        onSubmit={async (e) => {
          const v = values(e);
          if (
            await send({
              ...v,
              action: "task",
              id: t?.id,
              stage: Number(v.stage),
              weight: Number(v.weight),
              assignee: v.assignee ? Number(v.assignee) : null,
              approval: v.approval === "default" ? null : v.approval === "on",
            })
          )
            close();
        }}
      >
        <label>
          عنوان وظیفه
          <input required name="title" defaultValue={t?.title} maxLength={200} autoFocus />
        </label>
        <label>
          توضیح
          <textarea rows={2} name="description" maxLength={3000} defaultValue={t?.description} />
        </label>
        <div className="two">
          <label>
            مرحله
            <select name="stage" defaultValue={t?.stage ?? p.stage}>
              {p.stages.map((s, i) => (
                <option key={i} value={i}>
                  {s.name}
                </option>
              ))}
            </select>
          </label>
          <label>
            مسئول
            <select name="assignee" defaultValue={t?.assignee ?? ""}>
              <option value="">بدون مسئول</option>
              {members
                .filter((m) => m.active && p.team.includes(m.id) && m.role !== "client")
                .map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                    {p.duties[m.id] ? " · " + p.duties[m.id].title : ""}
                  </option>
                ))}
            </select>
          </label>
          <label>
            مهلت
            <input type="date" name="deadline" defaultValue={t?.deadline ?? ""} />
          </label>
          <label>
            اولویت
            <select name="priority" defaultValue={t?.priority ?? "medium"}>
              {options(priorities)}
            </select>
          </label>
        </div>
        <fieldset>
          <legend>وزن وظیفه</legend>
          <div className="row">
            {weights.map((w) => (
              <label className="chip-check" key={w}>
                <input
                  type="radio"
                  name="weight"
                  value={w}
                  defaultChecked={(t?.weight ?? 1) === w}
                />
                {n(w)}
              </label>
            ))}
          </div>
          <small>
            {p.mode === "simple"
              ? "در حالت ساده همهٔ وظایف سهم یکسان دارند. وزن برای تغییر روش ذخیره می‌شود."
              : "وزن بیشتر به معنی حجم کار بیشتر است. اولویت تغییری در درصد ایجاد نمی‌کند."}
          </small>
        </fieldset>
        <label>
          تأیید تکمیل
          <select
            name="approval"
            defaultValue={t?.approval == null ? "default" : t.approval ? "on" : "off"}
          >
            <option value="default">
              طبق پروژه · {p.approval ? "با تأیید مدیر" : "بدون تأیید"}
            </option>
            <option value="on">همیشه نیازمند تأیید مدیر</option>
            <option value="off">بدون نیاز به تأیید</option>
          </select>
        </label>
        <Submit>{t ? "ذخیره تغییرات" : "افزودن وظیفه"}</Submit>
      </form>
    </Dialog>
  );
}
export function Tasks({ p }: { p: Project }) {
  const {
    data: { user, members },
    send,
    clear,
    busy,
  } = useWork();
  const [form, setForm] = useState<Task | "new" | null>(null);
  const [back, setBack] = useState<Task | null>(null);
  const [status, filter] = useState("");
  const [stage, choose] = useState("");
  const [mine, toggle] = useState(false);
  const list = p.tasks.filter(
    (t) =>
      (status === "" || t.status === status) &&
      (stage === "" || t.stage === Number(stage)) &&
      (!mine || t.assignee === user.id)
  );
  const close = () => {
    setBack(null);
    setForm(null);
    clear();
  };
  function decide(t: Task, step: TaskAction) {
    if (step === "return") setBack(t);
    else if (step !== "cancel" || window.confirm("این وظیفه از محاسبهٔ پیشرفت کنار گذاشته شود؟"))
      void send({ action: "status", id: t.id, step });
  }
  return (
    <div className="stack">
      <div className="between">
        <h2>
          وظایف پروژه <small>{n(list.length)}</small>
        </h2>
        {p.manage && !p.closed && (
          <button
            className="primary"
            onClick={() => {
              clear();
              setForm("new");
            }}
          >
            <Plus size={17} />
            وظیفهٔ جدید
          </button>
        )}
      </div>
      <div className="row">
        <select
          aria-label="مرحله"
          className="fit"
          value={stage}
          onChange={(e) => choose(e.target.value)}
        >
          <option value="">همهٔ مراحل</option>
          {p.stages.map((s, i) => (
            <option key={i} value={i}>
              {s.name}
            </option>
          ))}
        </select>
        <select
          className="fit"
          aria-label="وضعیت"
          value={status}
          onChange={(e) => filter(e.target.value)}
        >
          <option value="">همهٔ وضعیت‌ها</option>
          {options(statuses)}
        </select>
        <label className="chip-check">
          <input type="checkbox" checked={mine} onChange={(e) => toggle(e.target.checked)} />
          فقط وظایف من
        </label>
        {!!p.review_count && (
          <button
            className="plain"
            onClick={() => {
              choose("");
              toggle(false);
              filter("review");
            }}
          >
            <ClipboardCheck size={16} />
            {n(p.review_count)} در صف تأیید
          </button>
        )}
      </div>
      {!list.length && (
        <Empty>
          {p.tasks.length ? "وظیفه‌ای با این فیلتر پیدا نشد." : "هنوز وظیفه‌ای ثبت نشده است."}
        </Empty>
      )}
      {p.stages.map((s, i) => {
        const group = list.filter((t) => t.stage === i);
        if (!group.length) return null;
        return (
          <section key={i} className="panel">
            <div className="between">
              <h3>
                <i className="indicator" style={{ background: s.color }} />
                {s.name}
              </h3>
              <small>{n(group.length)} وظیفه</small>
            </div>
            {group.map((t) => {
              const review = needsReview(t, p.approval);
              return (
                <article className="line stack thin" key={t.id}>
                  <div className="between">
                    <div className="row">
                      <b>{t.title}</b>
                      <span className={"tag " + t.status}>{statuses[t.status]}</span>
                      {p.manage && !p.closed && ["todo", "doing"].includes(t.status) && (
                        <button
                          className="icon"
                          aria-label={"ویرایش " + t.title}
                          onClick={() => {
                            clear();
                            setForm(t);
                          }}
                        >
                          <Pencil size={15} />
                        </button>
                      )}
                    </div>
                    <small>
                      {members.find((m) => m.id === t.assignee)?.name ?? "بدون مسئول"} ·{" "}
                      {day(t.deadline)}
                    </small>
                  </div>
                  {t.description && <p className="copy">{t.description}</p>}
                  {t.feedback && <p className="notice">درخواست اصلاح · {t.feedback}</p>}
                  <div className="between">
                    <small>
                      وزن {n(t.weight)} · اولویت {priorities[t.priority]} ·{" "}
                      {t.status === "review"
                        ? "نیازمند بررسی"
                        : (t.approval === null ? "طبق پروژه، " : "استثنا، ") +
                          (review ? "با تأیید" : "بدون تأیید")}
                    </small>
                    <div className="row tiny">
                      {!p.closed &&
                        actions(t.status, p.manage, t.assignee === user.id).map((a) => (
                          <button
                            type="button"
                            disabled={busy}
                            key={a}
                            onClick={() => decide(t, a)}
                            className={
                              a === "approve" || a === "submit"
                                ? "primary small"
                                : a === "cancel"
                                  ? "plain small"
                                  : "secondary small"
                            }
                          >
                            {a === "submit" && review ? "ارسال برای تأیید" : actionLabels[a]}
                          </button>
                        ))}
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        );
      })}
      {form && <TaskForm p={p} t={form === "new" ? undefined : form} close={close} />}
      {back && (
        <Dialog title="بازگشت برای اصلاح" close={close}>
          <form
            className="stack"
            onSubmit={async (e) => {
              const v = values(e);
              if (await send({ action: "status", step: "return", id: back.id, reason: v.reason }))
                close();
            }}
          >
            <label>
              توضیحات برای مسئول کار
              <textarea name="reason" required maxLength={500} />
            </label>
            <Submit>ارسال برای اصلاح</Submit>
          </form>
        </Dialog>
      )}
    </div>
  );
}
