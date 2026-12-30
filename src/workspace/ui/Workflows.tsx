"use client";
import { useState } from "react";
import { GripVertical, ArrowUp, ArrowDown, Plus, Copy, Pencil, Trash2 } from "lucide-react";
import {
  industries,
  roles,
  preset,
  stageColors,
  phaseLabels,
  modes,
  type Template,
  type Stage,
  type Project,
} from "../model";
import { Dialog, Palette, Submit, options, values, useWork, n } from "./common";
export function StageEditor({ steps, set }: { steps: Stage[]; set: (steps: Stage[]) => void }) {
  function update(i: number, change: Partial<Stage>) {
    set(steps.map((s, j) => (i === j ? { ...s, ...change } : s)));
  }
  function move(from: number, to: number) {
    if (from === to || !steps[from] || !steps[to]) return;
    const copy = steps.slice();
    copy.splice(to, 0, ...copy.splice(from, 1));
    set(copy);
  }
  return (
    <>
      {" "}
      <small>
        ترتیب را با کشیدن مرحله یا دکمه‌های بالا و پایین تغییر دهید. پروژه‌های قبلی ثابت می‌مانند.
      </small>
      {steps.map((s, i) => (
        <div
          className="step-box"
          key={i}
          draggable
          onDragStart={(e) => e.dataTransfer.setData("text/plain", String(i))}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            move(Number(e.dataTransfer.getData("text/plain")), i);
          }}
        >
          <div className="row">
            <GripVertical size={16} />
            <input
              className="grow"
              value={s.name}
              maxLength={60}
              placeholder="نام مرحله"
              required
              aria-label={"نام مرحله " + n(i + 1)}
              onChange={(e) => update(i, { name: e.target.value })}
            />
            <select
              aria-label="وضعیت استاندارد"
              className="fit"
              value={s.phase}
              onChange={(e) => update(i, { phase: e.target.value as Stage["phase"] })}
            >
              {options(phaseLabels)}
            </select>
          </div>
          <div className="between">
            <Palette value={s.color} choices={stageColors} set={(color) => update(i, { color })} />
            <div className="row tiny">
              <button
                className="icon"
                aria-label="بالا"
                type="button"
                disabled={!i}
                onClick={() => move(i, i - 1)}
              >
                <ArrowUp size={16} />
              </button>
              <button
                type="button"
                className="icon"
                disabled={i === steps.length - 1}
                aria-label="پایین"
                onClick={() => move(i, i + 1)}
              >
                <ArrowDown size={16} />
              </button>
              <button
                className="icon"
                type="button"
                disabled={steps.length === 1}
                aria-label="حذف مرحله"
                onClick={() => set(steps.filter((_, j) => j !== i))}
              >
                <Trash2 size={16} />
              </button>
            </div>
          </div>
        </div>
      ))}
      <div className="between">
        <button
          className="secondary"
          type="button"
          disabled={steps.length >= 20}
          onClick={() =>
            set([
              ...steps,
              { name: "", color: stageColors[steps.length % stageColors.length], phase: "doing" },
            ])
          }
        >
          <Plus size={16} />
          مرحله
        </button>
      </div>
    </>
  );
}
function Editor({ template, close }: { template: Partial<Template>; close: () => void }) {
  const { send } = useWork();
  const [steps, set] = useState<Stage[]>(template.stages ?? preset("عمومی"));
  return (
    <Dialog title={template.id ? "ویرایش الگو" : "الگوی جدید"} close={close}>
      <form
        className="stack"
        onSubmit={async (e) => {
          const c = values(e);
          if (await send({ ...c, action: "template", id: template.id, stages: steps })) close();
        }}
      >
        <label>
          نام الگو
          <input required maxLength={90} name="name" defaultValue={template.name} />
        </label>
        {!template.stages && (
          <label>
            شروع از الگوی پیشنهادی
            <select onChange={(e) => set(preset(e.target.value as keyof typeof industries))}>
              {Object.keys(industries).map((i) => (
                <option key={i}>{i}</option>
              ))}
            </select>
          </label>
        )}
        <StageEditor steps={steps} set={set} />
        <div className="between">
          {" "}
          <Submit>ذخیره الگو</Submit>
        </div>
      </form>
    </Dialog>
  );
}
export function Templates() {
  const { data, clear } = useWork();
  const [editing, edit] = useState<Partial<Template> | null>(null);
  return (
    <div className="stack">
      <div className="between">
        <p>مراحل هر الگو هنگام ساخت پروژه به‌صورت مستقل کپی می‌شوند.</p>
        <button className="primary" onClick={() => edit({})}>
          <Plus size={16} />
          الگوی جدید
        </button>
      </div>
      {data.templates.map((t) => (
        <article key={t.id} className="panel">
          <div className="between">
            <h2>{t.name}</h2>
            <div className="row">
              <button
                className="secondary"
                onClick={() => edit({ name: "کپی " + t.name, stages: t.stages })}
              >
                <Copy size={16} />
                کپی
              </button>
              <button className="secondary" onClick={() => edit(t)}>
                <Pencil size={16} />
                ویرایش
              </button>
            </div>
          </div>
          <div className="row">
            {t.stages.map((s, i) => (
              <span key={i} className="phase" style={{ borderColor: s.color }}>
                {n(i + 1)}. {s.name}
                <small>{phaseLabels[s.phase]}</small>
              </span>
            ))}
          </div>
        </article>
      ))}
      {editing && (
        <Editor
          template={editing}
          close={() => {
            edit(null);
            clear();
          }}
        />
      )}
    </div>
  );
}
const sharing = {
  share_progress: "درصد تأییدشده و امکان ثبت نظر",
  share_stages: "مراحل و مرحلهٔ فعلی",
  share_deadline: "تاریخ تحویل",
  share_files: "فایل‌هایی که برای مشتری منتشر شده‌اند",
};
export function ProjectForm({ project: p, close }: { project?: Project; close: () => void }) {
  const {
    data: { templates, members, user },
    send,
    go,
  } = useWork();
  const [team, setTeam] = useState(p?.team ?? [user.id]);
  const available = members.filter((m) => m.active);
  const chosen = available.filter((m) => team.includes(m.id));
  const [template, choose] = useState(templates[0]?.id);
  const [mode, method] = useState(p?.mode ?? "weighted");
  const stages = p?.stages ?? templates.find((t) => t.id === template)?.stages;
  return (
    <Dialog close={close} title={p ? "تنظیمات پروژه" : "پروژهٔ جدید"}>
      <form
        className="stack"
        onSubmit={async (e) => {
          const f = new FormData(e.currentTarget);
          const v = values(e);
          const result = await send({
            name: v.name,
            description: v.description,
            deadline: v.deadline,
            action: p ? "settings" : "createProject",
            template,
            team: chosen.map((m) => m.id),
            duties: Object.fromEntries(
              chosen
                .filter((m) => m.role === "staff")
                .map((m) => [
                  m.id,
                  { title: v["title-" + m.id], responsibility: v["responsibility-" + m.id] },
                ])
            ),
            mode,
            approval: f.has("approval"),
            ...Object.fromEntries(Object.keys(sharing).map((k) => [k, f.has(k)])),
          });
          if (result) {
            close();
            if (result.project) go("project", result.project);
          }
        }}
      >
        <label>
          نام پروژه
          <input
            name="name"
            defaultValue={p?.name}
            maxLength={120}
            required
            placeholder="عنوان قابل نمایش برای مشتری"
          />
        </label>
        <label>
          توضیحات داخلی
          <textarea name="description" maxLength={2500} rows={2} defaultValue={p?.description} />
        </label>
        {!p && (
          <>
            <label>
              الگوی فرایند
              <select required value={template} onChange={(e) => choose(Number(e.target.value))}>
                {templates.map((t) => (
                  <option value={t.id} key={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="row">
              {stages?.map((s) => (
                <span className="phase" key={s.name} style={{ borderColor: s.color }}>
                  {s.name}
                </span>
              ))}
            </div>
          </>
        )}
        <label>
          تاریخ تحویل
          <input type="date" name="deadline" defaultValue={p?.deadline ?? ""} />
        </label>
        <fieldset className="stack thin">
          <legend>تیم پروژه</legend>
          <small>
            برای هر کارمند، عنوان او را در این پروژه بنویسید. عنوان دسترسی‌ها را تغییر نمی‌دهد.
          </small>
          {available
            .filter((m) => m.role !== "client")
            .map((m) => {
              const selected = team.includes(m.id);
              return (
                <div
                  className={selected && m.role === "staff" ? "step-box" : "stack thin"}
                  key={m.id}
                >
                  <label className="checkbox">
                    <input
                      type="checkbox"
                      checked={selected}
                      disabled={!p && m.id === user.id}
                      onChange={(e) =>
                        setTeam(
                          e.target.checked ? [...team, m.id] : team.filter((id) => id !== m.id)
                        )
                      }
                    />
                    {m.name} · {roles[m.role]}
                    {m.id === user.id ? " (شما)" : ""}
                  </label>
                  {m.role === "staff" && selected && (
                    <>
                      <label>
                        عنوان {m.name} در این پروژه
                        <input
                          required
                          maxLength={80}
                          defaultValue={p?.duties[m.id]?.title}
                          name={"title-" + m.id}
                          placeholder="مثلاً طراح ارشد"
                        />
                      </label>
                      <label>
                        مسئولیت‌های اصلی
                        <textarea
                          rows={2}
                          maxLength={350}
                          name={"responsibility-" + m.id}
                          defaultValue={p?.duties[m.id]?.responsibility}
                          placeholder="مثلاً تهیهٔ نقشه و بازبینی طرح نهایی"
                        />
                      </label>
                    </>
                  )}
                </div>
              );
            })}
          {available.filter((m) => m.role !== "client").length === 1 && (
            <small>برای افزودن همکار، ابتدا او را از بخش «اعضا و واحدها» دعوت کنید.</small>
          )}
        </fieldset>
        {available.some((m) => m.role === "client") && (
          <fieldset>
            <legend>مشتریان پروژه</legend>
            <div className="row">
              {available
                .filter((m) => m.role === "client")
                .map((m) => (
                  <label className="chip-check" key={m.id}>
                    <input
                      type="checkbox"
                      checked={team.includes(m.id)}
                      onChange={(e) =>
                        setTeam(
                          e.target.checked ? [...team, m.id] : team.filter((id) => id !== m.id)
                        )
                      }
                    />
                    {m.name}
                  </label>
                ))}
            </div>
          </fieldset>
        )}
        <label>
          روش محاسبه پیشرفت
          <select value={mode} onChange={(e) => method(e.target.value as Project["mode"])}>
            {options(modes)}
          </select>
          <small>
            {mode === "manual"
              ? "درصد گزارش‌شده را مدیر وارد می‌کند. برآورد وزنی برای مقایسه باقی می‌ماند."
              : mode === "simple"
                ? "هر وظیفه یک سهم دارد."
                : "درصد بر اساس وزن وظایف تکمیل‌شده محاسبه می‌شود."}
          </small>
        </label>
        <label className="checkbox">
          <input type="checkbox" defaultChecked={p?.approval ?? true} name="approval" />
          تکمیل وظایف به تأیید مدیر نیاز دارد
        </label>
        <small>
          برای هر وظیفه می‌توانید استثنا تعیین کنید. موارد در صف تأیید با تغییر پیش‌فرض همچنان منتظر
          بررسی می‌مانند.
        </small>
        {p ? (
          <fieldset className="stack thin">
            <legend>اطلاعات پرتال مشتری</legend>
            {Object.entries(sharing).map(([k, label]) => (
              <label className="checkbox" key={k}>
                <input type="checkbox" name={k} defaultChecked={p[k as keyof typeof sharing]} />
                {label}
              </label>
            ))}
            <small>
              پیام‌های بخش مشتری با همهٔ مشتریان این پروژه مشترک است. وظایف و گفت‌وگوی داخلی
              خصوصی‌اند.
            </small>
          </fieldset>
        ) : (
          <small>
            اطلاعات پروژه در آغاز خصوصی است. پس از ایجاد، نمایش گزارش و فایل‌ها را در تنظیمات مدیریت
            کنید.
          </small>
        )}
        <Submit>{p ? "ذخیره تغییرات" : "ایجاد پروژه"}</Submit>
      </form>
    </Dialog>
  );
}
