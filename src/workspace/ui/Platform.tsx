"use client";
import { Provision } from "./Provision";
import { operatorRequest } from "./operatorRequest";
import { useState } from "react";
import Link from "next/link";
import { useQuery } from "@tanstack/react-query";
import {
  Building2,
  Layers3,
  ArrowUpRight,
  Headphones,
  RefreshCw,
  LogOut,
  ShieldCheck,
  Search,
} from "lucide-react";
import {
  plans,
  intakeNames,
  statusNames,
  setupLabels,
  type PlatformOrg,
  type PlatformPage,
  type Command,
} from "../model";
import { Alert, Logo, Empty, Submit, n, values, day } from "./common";
import "./platform.css";

const filters = {
  all: "همهٔ سازمان‌ها",
  plans: "درخواست ارتقا",
  setup: "راه‌اندازی اختصاصی",
  handoff: "در انتظار تحویل",
};
const actions = {
  approve: "فعال‌سازی طرح",
  decline: "رد درخواست",
  start: "شروع راه‌اندازی",
  complete: "اتمام راه‌اندازی",
};
type Action = keyof typeof actions;
type Filter = keyof typeof filters;
export function Platform() {
  const [detail, openDetail] = useState<number | null | undefined>();
  const [page, paginate] = useState(1);
  const [q, search] = useState("");
  const [filter, choose] = useState<Filter>("all");
  const [busy, wait] = useState(false);
  const [error, fail] = useState("");
  const [notice, notify] = useState("");
  const [decision, select] = useState<{ item: PlatformOrg; action: Action } | null>(null);
  const query = useQuery({
    queryKey: ["operator", filter, q, page],
    queryFn: () =>
      operatorRequest<PlatformPage>("?" + new URLSearchParams({ q, filter, page: String(page) })),
    retry: false,
    staleTime: 0,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const data = query.data;
  function reset() {
    select(null);
    fail("");
    notify("");
  }
  async function submit(c: Command) {
    if (busy) return;
    wait(true);
    fail("");
    notify("");
    try {
      await operatorRequest("", c);
      if (c.action === "logout") {
        window.location.replace("/platform");
        return;
      }
      select(null);
      if (c.action !== "login") notify("تغییر ثبت شد.");
      if (page !== 1) paginate(1);
      else await query.refetch();
    } catch (e) {
      fail((e as Error).message);
      if (c.action !== "login") {
        select(null);
        await query.refetch();
      }
    } finally {
      wait(false);
    }
  }
  if (query.isError)
    return (
      <main className="mdr center">
        <div className="panel narrow">
          <Logo />
          <Alert message={query.error.message} />
          <button className="primary" onClick={() => void query.refetch()}>
            تلاش دوباره
          </button>
        </div>
      </main>
    );
  if (data === undefined)
    return (
      <main className="mdr center" role="status">
        دریافت اطلاعات…
      </main>
    );
  if (data === null)
    return (
      <main className="mdr center operator-login">
        <form
          className="panel narrow"
          onSubmit={(e) => void submit({ action: "login", key: values(e).key })}
        >
          <div className="between">
            <Logo />
            <ShieldCheck size={30} />
          </div>
          <h1>ورود مدیر سامانه</h1>
          <p className="muted">مدیریت اشتراک و راه‌اندازی شرکت‌ها</p>
          <label>
            کلید خصوصی مدیر سامانه
            <input
              type="password"
              autoComplete="current-password"
              dir="ltr"
              required
              name="key"
              maxLength={128}
            />
          </label>
          <Alert message={error} />
          <Submit busy={busy}>ورود به پنل مدیریت</Submit>
          <Link className="plain" href="/workspace">
            ورود اعضای سازمان‌ها
          </Link>
        </form>
      </main>
    );
  const stats = [
    { title: "سازمان‌ها", value: data.summary.total, Icon: Building2 },
    { title: "طرح‌های ارتقایافته", value: data.summary.upgraded, Icon: Layers3 },
    { title: "در انتظار ارتقا", value: data.summary.pending, Icon: ArrowUpRight },
    { title: "راه‌اندازی‌های باز", value: data.summary.assistance, Icon: Headphones },
  ];
  function button(item: PlatformOrg, action: Action) {
    return (
      <button
        className={action === "decline" ? "plain small" : "secondary small"}
        disabled={busy}
        onClick={() => {
          reset();
          select({ item, action });
        }}
      >
        {actions[action]}
      </button>
    );
  }
  return (
    <div className="mdr operator">
      <header>
        <div className="between">
          <div className="row">
            <Logo />
            <span className="tag">مدیریت سامانه</span>
          </div>
          <div className="row">
            <button
              className="icon"
              aria-label="تازه‌سازی"
              disabled={busy || query.isFetching}
              onClick={() => {
                reset();
                void query.refetch();
              }}
            >
              <RefreshCw size={17} />
            </button>
            <button
              className="secondary small"
              disabled={busy}
              onClick={() => void submit({ action: "logout" })}
            >
              <LogOut size={16} />
              خروج
            </button>
          </div>
        </div>
      </header>
      <main className="stack spacious">
        <section className="stack thin">
          <div className="between">
            <h1>سازمان‌ها و درخواست‌ها</h1>
            <button
              className="primary"
              onClick={() => {
                reset();
                openDetail(null);
              }}
            >
              ایجاد سازمان جدید
            </button>
          </div>
          <p className="muted">
            فعال‌سازی اشتراک پس از توافق با شرکت انجام می‌شود. این پنل به محتوای پروژه‌ها دسترسی
            ندارد.
          </p>
        </section>
        <div className="metrics">
          {stats.map(({ Icon, title, value }) => (
            <div key={title} className="metric">
              <span className="swatch">
                <Icon size={20} />
              </span>
              <div>
                <small>{title}</small>
                <strong>{n(value)}</strong>
              </div>
            </div>
          ))}
        </div>
        <section className="panel">
          <div className="between">
            <div className="tabs">
              {(Object.keys(filters) as Filter[]).map((k) => (
                <button
                  key={k}
                  disabled={busy}
                  aria-pressed={k === filter}
                  onClick={() => {
                    reset();
                    choose(k);
                    paginate(1);
                  }}
                >
                  {filters[k]}
                </button>
              ))}
            </div>
            <form
              className="row"
              onSubmit={(e) => {
                const v = values(e);
                reset();
                paginate(1);
                search(v.q.trim());
              }}
            >
              <label className="grow">
                <input
                  name="q"
                  type="search"
                  defaultValue={q}
                  maxLength={90}
                  placeholder="نام یا شناسهٔ سازمان"
                  aria-label="جست‌وجوی سازمان"
                />
              </label>
              <button className="dark" aria-label="جست‌وجو" disabled={busy}>
                <Search size={18} />
              </button>
            </form>
          </div>
          {notice && (
            <p role="status" className="saved">
              {notice}
            </p>
          )}
          <Alert message={error} />
          {data.orgs.length === 0 && <Empty>سازمانی برای نمایش در این بخش وجود ندارد.</Empty>}
          {data.orgs.map((item) => (
            <article className="line stack" key={item.id}>
              <div className="op-record">
                <div className="stack thin">
                  <h2>{item.name}</h2>
                  <small>{item.owner_name}</small>
                  <button
                    className="plain small"
                    onClick={() => {
                      reset();
                      openDetail(item.id);
                    }}
                  >
                    پرونده و مدیریت
                  </button>
                  <small>
                    شناسه {n(item.id)} · {item.industry}
                  </small>
                </div>
                <div>
                  {item.ends_at && <small className="block">تا {day(item.ends_at)}</small>}
                  <b>
                    {plans[item.plan].name}
                    {item.trial ? " · آزمایشی" : ""}
                  </b>
                  <div>
                    <span
                      className={
                        "tag " +
                        (item.handoff && item.handoff !== "accepted"
                          ? "review"
                          : item.status === "active"
                            ? "done"
                            : "")
                      }
                    >
                      {item.handoff && item.handoff !== "accepted"
                        ? intakeNames[item.handoff]
                        : statusNames[item.status]}
                    </span>
                  </div>
                  <small className="block">
                    {n(item.seats)}
                    {(item.capacity ?? plans[item.plan].seats)
                      ? " از " + n((item.capacity ?? plans[item.plan].seats)!)
                      : ""}{" "}
                    عضو داخلی
                  </small>
                </div>
                <div className="stack thin">
                  {item.requested ? (
                    <>
                      <span>ارتقا به {plans[item.requested].name}</span>
                      <div className="row">
                        {button(item, "approve")}
                        {button(item, "decline")}
                      </div>
                    </>
                  ) : (
                    <small>بدون درخواست ارتقا</small>
                  )}
                </div>
                <div className="stack thin">
                  {item.setup_status ? (
                    <>
                      <b>راه‌اندازی · {setupLabels[item.setup_status]}</b>
                      <bdi>{item.setup_contact}</bdi>
                      {item.setup_status !== "done" &&
                        button(item, item.setup_status === "pending" ? "start" : "complete")}
                    </>
                  ) : (
                    <small>
                      {item.handoff && item.handoff !== "accepted"
                        ? "در حال آماده‌سازی"
                        : item.handoff
                          ? "ساخته‌شده توسط مدیر سامانه"
                          : "راه‌اندازی مستقل"}
                    </small>
                  )}
                </div>
              </div>
              {decision?.item.id === item.id && (
                <div className="between notice">
                  <span>
                    {actions[decision.action]} برای «{item.name}»
                    {(decision.action === "approve" || decision.action === "decline") &&
                    decision.item.requested
                      ? " · " + plans[decision.item.requested].name
                      : ""}
                    ؟
                  </span>
                  <div className="row">
                    <button
                      className="primary small"
                      disabled={busy}
                      onClick={() =>
                        void submit({
                          action: decision.action,
                          org: item.id,
                          revision: decision.item.revision,
                          plan: decision.item.requested,
                        })
                      }
                    >
                      تأیید و ثبت
                    </button>
                    <button className="plain" disabled={busy} onClick={reset}>
                      انصراف
                    </button>
                  </div>
                </div>
              )}
            </article>
          ))}
          {(page > 1 || data.more) && (
            <div className="between">
              <button
                className="secondary"
                disabled={busy || page === 1}
                onClick={() => {
                  reset();
                  paginate(page - 1);
                }}
              >
                قبلی
              </button>
              <span>صفحهٔ {n(page)}</span>
              <button
                className="secondary"
                disabled={busy || !data.more}
                onClick={() => {
                  reset();
                  paginate(page + 1);
                }}
              >
                بعدی
              </button>
            </div>
          )}
        </section>
      </main>
      {detail !== undefined && (
        <Provision
          id={detail}
          close={() => openDetail(undefined)}
          refresh={() => {
            reset();
            notify("تغییرات پرونده ثبت شد.");
            if (page !== 1) paginate(1);
            else void query.refetch();
          }}
        />
      )}
    </div>
  );
}
