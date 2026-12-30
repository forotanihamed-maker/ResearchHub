"use client";
import { useState } from "react";
import {
  ArrowLeft,
  ArrowUpLeft,
  BriefcaseBusiness,
  CalendarDays,
  CheckCircle2,
  ClipboardCheck,
  Clock3,
  Plus,
  Users,
  Search,
} from "lucide-react";
import { type Summary, admin, statuses, plans, setupLabels } from "../model";
import { ProjectForm } from "./Workflows";
import { Empty, Progress, day, n, pct, useWork } from "./common";
function ProjectCard({ p }: { p: Summary }) {
  const { go, data } = useWork();
  const current = p.stages?.[p.stage ?? 0];
  const customer = data.org.role === "client";
  const value = customer || p.mode === "manual" ? p.reported : p.calculated;
  return (
    <button className="tile panel" onClick={() => go("project", p.id)}>
      <div className="between">
        <span className="swatch">
          <BriefcaseBusiness size={21} />
        </span>
        <span className="tag">
          <i
            className="indicator"
            style={{ backgroundColor: p.closed ? "#8c93a0" : (current?.color ?? "var(--accent)") }}
          />
          {p.closed ? "بسته" : (current?.name ?? "فعال")}
        </span>
      </div>
      <h3>
        {p.name}
        <ArrowUpLeft size={16} />
      </h3>
      {(!customer || p.reported !== undefined) && (
        <div className="stack thin">
          <div className="between">
            <small>{customer || p.mode === "manual" ? "گزارش تأییدشده" : "پیشرفت کار"}</small>
            <b>{pct(value)}</b>
          </div>
          <Progress value={value} />
        </div>
      )}
      <div className="between">
        <small>
          {p.deadline ? (
            <span className="row">
              <CalendarDays size={15} />
              {day(p.deadline)}
            </span>
          ) : customer ? (
            "مشاهدهٔ پروژه"
          ) : (
            "بدون مهلت"
          )}
        </small>
        {!!p.review_count && <span className="tag review">{n(p.review_count)} در انتظار</span>}
      </div>
    </button>
  );
}
function MyWork({ short = false }: { short?: boolean }) {
  const {
    data: { myTasks, projects, user },
    go,
  } = useWork();
  return (
    <section className="panel">
      <div className="between">
        <h2>
          کارهای من <small>{n(myTasks.length)}</small>
        </h2>
        {short && (
          <button className="plain" onClick={() => go("tasks")}>
            همه <ArrowLeft size={16} />
          </button>
        )}
      </div>
      {!myTasks.length && <Empty>کار بازی برای شما یا در صف بررسی شما نیست.</Empty>}
      {myTasks.slice(0, short ? 5 : undefined).map((t) => (
        <button
          className="line between full"
          key={t.id}
          onClick={() => go("project", t.project_id)}
        >
          <span className="row">
            <i className={"indicator " + t.status} />
            <span>
              <b>{t.title}</b>
              <small className="block">
                {projects.find((p) => p.id === t.project_id)?.name}
                {t.assignee !== user.id ? " · برای بررسی شما" : ""}
              </small>
            </span>
          </span>
          <span className="row">
            <small>{day(t.deadline)}</small>
            <span className={"tag " + t.status}>{statuses[t.status]}</span>
          </span>
        </button>
      ))}
    </section>
  );
}
export function Dashboard({ view }: { view: string }) {
  const {
    data: { org, projects, user, members, myTasks },
    go,
    clear,
  } = useWork();
  const [newProject, show] = useState(false);
  const [search, find] = useState("");
  const [status, filter] = useState("all");
  const customer = org.role === "client";
  const canCreate = admin(org.role);
  const active = projects.filter((p) => !p.closed);
  const visible = projects.filter(
    (p) =>
      (status === "all" || (status === "closed") === p.closed) &&
      p.name.toLowerCase().includes(search.trim().toLowerCase())
  );
  const home = view === "home";
  if (view === "tasks" && !customer) return <MyWork />;
  const create = canCreate && (
    <button
      className="primary"
      onClick={() => {
        clear();
        show(true);
      }}
    >
      <Plus size={18} />
      پروژهٔ جدید
    </button>
  );
  return (
    <div className="stack spacious">
      {home && (
        <>
          <div className="between">
            <div>
              <h1>{customer ? "پروژه‌های شما" : "سلام، " + user.name.split(" ")[0]}</h1>
              <p className="muted">
                {customer
                  ? "گزارش‌ها، تحویل‌ها و گفت‌وگوهای مشترک با " + org.name
                  : org.role === "owner"
                    ? "مدیریت سازمان، اشتراک و پروژه‌ها"
                    : org.role === "admin"
                      ? "پروژه‌های تیم و کارهای منتظر تأیید"
                      : "وظایف واگذارشده و پروژه‌های من"}
              </p>
            </div>
            {create}
          </div>
          {org.role === "owner" && (
            <section className="panel owner-strip">
              <div className="between">
                <div className="stack thin">
                  <h2>
                    {org.name}{" "}
                    <span className="tag done">طرح {plans[org.plan ?? "free"].name}</span>
                  </h2>
                  <small>
                    {n(members.filter((m) => m.active && m.role !== "client").length)} عضو داخلی
                    فعال
                    {org.setup_status
                      ? " · راه‌اندازی اختصاصی " + setupLabels[org.setup_status]
                      : ""}
                  </small>
                </div>
                <div className="row">
                  <button className="secondary" onClick={() => go("people")}>
                    دعوت و مدیریت اعضا
                  </button>
                  <button className="dark" onClick={() => go("plan")}>
                    اشتراک و راه‌اندازی
                  </button>
                </div>
              </div>
            </section>
          )}
          {org.role === "admin" && (
            <div className="between notice">
              <b>مدیریت روزانهٔ تیم</b>
              <div className="row">
                <button className="plain" onClick={() => go("people")}>
                  اعضای تیم
                </button>
                <button className="plain" onClick={() => go("templates")}>
                  تنظیم فرایندها
                </button>
              </div>
            </div>
          )}
          {org.role === "staff" && <MyWork short />}
          {canCreate && (
            <div className="metrics">
              {[
                { label: "پروژه‌های فعال", value: active.length, icon: BriefcaseBusiness },
                { label: "کارهای من", value: myTasks.length, icon: Clock3 },
                {
                  label: "در انتظار تأیید",
                  value: active.reduce((sum, p) => sum + (p.review_count ?? 0), 0),
                  icon: ClipboardCheck,
                },
                {
                  label: "پروژه‌های بسته",
                  value: projects.length - active.length,
                  icon: CheckCircle2,
                },
              ].map(({ label, value, icon: Icon }) => (
                <div className="metric" key={label}>
                  <span className="swatch">
                    <Icon size={21} />
                  </span>
                  <span>
                    <small>{label}</small>
                    <strong>{n(value)}</strong>
                  </span>
                </div>
              ))}
            </div>
          )}
        </>
      )}
      <section className="stack">
        <div className="between">
          <h2>{home ? "آخرین پروژه‌ها" : "همهٔ پروژه‌ها"}</h2>
          {home ? (
            <button className="plain" onClick={() => go("projects")}>
              مشاهده همه <ArrowLeft size={16} />
            </button>
          ) : (
            create
          )}
        </div>
        {!home && (
          <div className="row">
            <label className="search">
              <Search size={17} />
              <input
                value={search}
                onChange={(e) => find(e.target.value)}
                placeholder="جست‌وجوی پروژه…"
                aria-label="جست‌وجوی پروژه"
              />
            </label>
            <select
              className="fit"
              aria-label="وضعیت"
              value={status}
              onChange={(e) => filter(e.target.value)}
            >
              <option value="all">همهٔ وضعیت‌ها</option>
              <option value="open">فعال</option>
              <option value="closed">بسته</option>
            </select>
          </div>
        )}
        {visible.length ? (
          <div className="tiles">
            {visible.slice(0, home ? 3 : undefined).map((p) => (
              <ProjectCard p={p} key={p.id} />
            ))}
          </div>
        ) : (
          <section className="panel">
            <Empty>
              {projects.length
                ? "پروژه‌ای پیدا نشد."
                : canCreate
                  ? "اولین پروژه را با یکی از الگوهای آماده ایجاد کنید."
                  : "هنوز پروژه‌ای به حساب شما اختصاص داده نشده است."}
            </Empty>
          </section>
        )}
      </section>
      {home && canCreate && (
        <div className="layout-side">
          <MyWork />
          <section className="panel">
            <h2>همکاران</h2>
            {members
              .filter((m) => m.active && m.role !== "client")
              .slice(0, 5)
              .map((m) => (
                <div className="row" key={m.id}>
                  <span className="avatar">{m.name[0]}</span>
                  {m.name}
                </div>
              ))}
            {admin(org.role) && (
              <button className="secondary" onClick={() => go("people")}>
                <Users size={16} />
                مدیریت اعضا
              </button>
            )}
          </section>
        </div>
      )}
      {newProject && (
        <ProjectForm
          close={() => {
            show(false);
            clear();
          }}
        />
      )}
    </div>
  );
}
