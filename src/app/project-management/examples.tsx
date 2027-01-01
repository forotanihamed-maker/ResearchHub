"use client";

import { useState } from "react";
import { ArrowLeft, Check, ChevronLeft, Circle, CircleCheck, Eye, RotateCcw } from "lucide-react";
import { industries, statuses } from "@/workspace/model";
import { sample } from "@/workspace/sample";

export function ProjectDemo() {
  const [client, showClient] = useState(false);
  const [approved, approve] = useState(false);
  const tasks = sample.tasks.map((task) => ({
    ...task,
    status: approved && task.status === "review" ? ("done" as const) : task.status,
  }));
  const review = sample.tasks.find((t) => t.status === "review")!;

  return (
    <section className="wrap section tour" id="demo" aria-labelledby="demo-heading">
      <div className="demo-intro">
        <p className="campaign-label">نمونهٔ تعاملی مدار</p>
        <h2 id="demo-heading">یک پروژه، دو نمای متفاوت</h2>
        <p className="summary">
          در پروژهٔ نمونهٔ {sample.name}، «{review.title}» را تأیید کنید. سپس نمای مشتری را باز کنید
          تا ببینید چگونه گفت‌وگوی مشترک از کارهای داخلی تیم جدا می‌ماند.
        </p>
        <div className="switches" role="group" aria-label="انتخاب نمای پروژه">
          <button aria-pressed={!client} onClick={() => showClient(false)}>
            نمای تیم
          </button>
          <button aria-pressed={client} onClick={() => showClient(true)}>
            نمای مشتری
          </button>
        </div>
      </div>
      <div className="example-shell">
        <div className="example-board">
          <div className="example-heading">
            <h3>{sample.project}</h3>
            <small>{client ? "پرتال مشتری" : "تیم داخلی"}</small>
          </div>
          {client ? (
            <div className="customer-message">
              <Eye size={26} />
              <strong>پیام {sample.name}</strong>
              <p>{sample.note}</p>
              <button onClick={() => showClient(false)}>
                دیدن نمای تیم
                <ArrowLeft size={16} />
              </button>
            </div>
          ) : (
            <>
              <ul aria-live="polite">
                {tasks.slice(2, 5).map(({ title, status }) => (
                  <li key={title} className={"example-" + status}>
                    {status === "done" ? <CircleCheck size={17} /> : <Circle size={15} />}
                    <span>{title}</span>
                    <small>{statuses[status]}</small>
                  </li>
                ))}
              </ul>
              <button className="approve" onClick={() => approve(!approved)}>
                {approved ? (
                  <>
                    <RotateCcw size={17} /> بازنشانی نمونه
                  </>
                ) : (
                  <>
                    <Check size={17} /> تأیید {review.title}
                  </>
                )}
              </button>
            </>
          )}
        </div>
      </div>
    </section>
  );
}

const sectors = [
  "فناوری و نرم‌افزار",
  "طراحی و معماری",
  "تبلیغات و بازاریابی",
  "ساختمان و عمران",
  "خدمات",
] as const;
export function Workflows() {
  const [active, select] = useState<(typeof sectors)[number]>(sectors[0]);
  return (
    <section className="industries" id="workflows" aria-labelledby="flow-heading">
      <div className="wrap section">
        <p className="campaign-label">الگوهای آمادهٔ فرایند</p>
        <h2 id="flow-heading">پروژه را به روش تیم خودتان پیش ببرید</h2>
        <p className="summary">
          حوزهٔ کاری‌تان را انتخاب کنید و مرحله‌های پیشنهادی را ببینید. در فضای کار می‌توانید نام و
          ترتیب هر مرحله را تغییر دهید.
        </p>
        <div className="sector-tabs" role="group" aria-label="حوزهٔ کاری">
          {sectors.map((sector) => (
            <button key={sector} aria-pressed={sector === active} onClick={() => select(sector)}>
              {sector}
            </button>
          ))}
        </div>
        <ol className="workflow" aria-live="polite" aria-label={"مراحل " + active}>
          {industries[active].map((stage, i) => (
            <li key={stage}>
              {i !== 0 && <ChevronLeft size={19} />}
              <span>{stage}</span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
