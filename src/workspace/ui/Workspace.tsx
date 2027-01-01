"use client";
import Link from "next/link";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useRouter, useSearchParams } from "next/navigation";
import { useState, useSyncExternalStore, type CSSProperties } from "react";
import {
  BriefcaseBusiness,
  Building2,
  ClipboardList,
  CreditCard,
  House,
  Layers3,
  LogOut,
  Menu,
  Plus,
  RefreshCw,
  Settings2,
  Users,
  UserRound,
  X,
} from "lucide-react";
import { AcceptOwner } from "./AcceptOwner";
import { admin, roles, statusNames, type Snapshot, type Command, type Result } from "../model";
import {
  Alert,
  Logo,
  Submit,
  WorkContext,
  api,
  day,
  post,
  useWork,
  values,
  type Space,
} from "./common";
import { Dashboard } from "./Dashboard";
import { ProjectPage } from "./Project";
import { Identity, People, Subscription } from "./Company";
import { Templates } from "./Workflows";
import { Entry } from "./Entry";
const subscribe = (notify: () => void) => {
  window.addEventListener("hashchange", notify);
  return () => window.removeEventListener("hashchange", notify);
};
const getOwner = () => location.hash.match(/^#owner=([a-f0-9]{64})$/)?.[1] ?? "";
const getJoin = () => location.hash.match(/^#join=([a-f0-9]{64})$/)?.[1] ?? "";
function AccountPane() {
  const { data, send } = useWork();
  return (
    <section className="panel narrow">
      <h2>{data.user.name}</h2>
      <p>
        <bdi>{data.user.email}</bdi>
      </p>
      <form
        className="stack"
        onSubmit={async (e) => {
          const form = e.currentTarget;
          const v = values(e);
          if (await send({ ...v, action: "password" })) form.reset();
        }}
      >
        <label>
          رمز فعلی
          <input type="password" required name="password" autoComplete="current-password" />
        </label>
        <label>
          رمز تازه
          <input
            type="password"
            name="newPassword"
            autoComplete="new-password"
            required
            minLength={8}
          />
        </label>
        <small>سایر نشست‌ها پس از تغییر رمز باطل می‌شوند.</small>
        <Submit>تغییر رمز</Submit>
      </form>
    </section>
  );
}
export function Workspace({ local }: { local: boolean }) {
  const router = useRouter();
  const params = useSearchParams();
  const ownerToken = useSyncExternalStore(subscribe, getOwner, () => "");
  const join = useSyncExternalStore(subscribe, getJoin, () => "");
  const cache = useQueryClient();
  const [error, fail] = useState("");
  const [busy, wait] = useState(false);
  const [success, notice] = useState("");
  const [expanded, expand] = useState(false);
  const orgId = Number(params.get("org")) || 0;
  const project = Number(params.get("project")) || 0;
  const view = params.get("view") ?? "home";
  const query = useQuery({
    queryKey: ["work", orgId, project],
    queryFn: ({ signal }) =>
      api<Snapshot>("?" + (orgId ? "org=" + orgId : "") + (project ? "&project=" + project : ""), {
        signal,
      }),
    retry: false,
    staleTime: 0,
    refetchOnWindowFocus: false,
    gcTime: 0,
  });
  const data = query.data;
  const org = data?.org;
  const clear = () => {
    fail("");
    notice("");
  };
  function go(next = "home", p?: number, o?: number) {
    clear();
    expand(false);
    router.push(
      "/workspace?org=" + (o ?? org?.id ?? "") + "&view=" + next + (p ? "&project=" + p : "")
    );
  }
  async function send(c: Command): Promise<Result | undefined> {
    if (busy) return;
    clear();
    wait(true);
    try {
      const context =
        project &&
        data?.project &&
        [
          "settings",
          "status",
          "requestFeedback",
          "stage",
          "close",
          "task",
          "message",
          "upload",
          "deleteFile",
          "publish",
          "feedback",
        ].includes(String(c.action))
          ? { project, revision: data.project.revision }
          : { revision: org?.revision };
      const result = await post({ org: org?.id, ...context, ...c });
      if (c.action === "logout") {
        cache.clear();
        location.replace(ownerToken ? "/workspace#owner=" + ownerToken : "/");
        return result;
      }
      if (c.action === "acceptOwner" && result.org) {
        cache.clear();
        location.replace("/workspace?org=" + result.org);
        return result;
      }
      if (result.org) {
        await cache.invalidateQueries({ queryKey: ["work"] });
        router.replace("/workspace?org=" + result.org);
        return result;
      }
      await cache.invalidateQueries({ queryKey: ["work"] });
      notice("تغییرات ثبت شد.");
      return result;
    } catch (e) {
      fail((e as Error).message);
      return;
    } finally {
      wait(false);
    }
  }
  if (query.isError)
    return (
      <div className="mdr center">
        <section className="panel narrow">
          <Logo />
          <Alert message={query.error.message} />
          <Link href="/workspace" className="secondary">
            بازگشت به فضای کار
          </Link>
          <button className="primary" onClick={() => void query.refetch()}>
            تلاش دوباره
          </button>
        </section>
      </div>
    );
  if (!data)
    return (
      <div className="mdr center">
        <p role="status">در حال دریافت فضای کار…</p>
      </div>
    );
  if (!data.user) return <Entry initial="login" local={local} invited={!!join || !!ownerToken} />;
  const user = data.user;
  if (ownerToken || join || !org || view === "create")
    return (
      <div className="mdr center">
        <section className="panel setup">
          <div className="between">
            <Logo />
            <button className="plain" onClick={() => void send({ action: "logout" })}>
              خروج از حساب
            </button>
          </div>
          {ownerToken ? (
            <AcceptOwner key={ownerToken} user={user} secret={ownerToken} busy={busy} send={send} />
          ) : join ? (
            <>
              <h2>دعوت به سازمان</h2>
              <p>
                با حساب <bdi>{user.email}</bdi> به سازمان دعوت‌کننده می‌پیوندید. تنها در صورتی ادامه
                دهید که لینک را از مدیر شرکت دریافت کرده‌اید.
              </p>
              <button
                className="primary"
                disabled={busy}
                onClick={() => void send({ action: "redeem", token: join })}
              >
                پذیرفتن دعوت
              </button>
            </>
          ) : (
            <>
              <h1>ساخت سازمان</h1>
              <p>اگر دعوت شده‌اید، لینک دریافتی از شرکت را در همین مرورگر باز کنید.</p>
              <Identity send={send} busy={busy} />
            </>
          )}
          {(ownerToken || join || org) && (
            <Link className="plain" href="/workspace">
              بازگشت به فضای کار
            </Link>
          )}
          <Alert message={error} />
        </section>
      </div>
    );
  const manager = admin(org.role);
  const nav = [
    {
      id: "home",
      name: { owner: "پنل مالک", admin: "مدیریت تیم", staff: "میز کار من", client: "پرتال مشتری" }[
        org.role
      ],
      icon: House,
      show: true,
    },
    { id: "projects", name: "پروژه‌ها", icon: BriefcaseBusiness, show: true },
    { id: "tasks", name: "کارهای من", icon: ClipboardList, show: org.role !== "client" },
    { id: "people", name: "اعضا و واحدها", icon: Users, show: manager },
    { id: "templates", name: "الگوهای فرایند", icon: Layers3, show: manager },
    { id: "settings", name: "تنظیمات سازمان", icon: Settings2, show: org.role === "owner" },
    { id: "plan", name: "اشتراک", icon: CreditCard, show: org.role === "owner" },
    { id: "profile", name: "حساب من", icon: UserRound, show: true },
  ].filter((i) => i.show);
  const selected = nav.find((i) => i.id === (data.project ? "projects" : view)) ?? nav[0];
  const tools = { data: data as Space, send, busy, error, clear, go };
  return (
    <WorkContext.Provider value={tools}>
      <div className="mdr shell" style={{ "--accent": org.color } as CSSProperties}>
        {expanded && (
          <button aria-label="بستن منو" className="veil" onClick={() => expand(false)} />
        )}
        <aside className={"rail " + (expanded ? "open" : "")}>
          <div className="between">
            <Link href="/workspace">
              <Logo />
            </Link>
            <button className="icon mobile" aria-label="بستن منو" onClick={() => expand(false)}>
              <X />
            </button>
          </div>
          <div className="org-picker">
            <span className="org-logo">
              {org.logo ? (
                <span style={{ backgroundImage: "url(" + org.logo + ")" }} />
              ) : (
                <Building2 size={19} />
              )}
            </span>
            <select
              aria-label="تغییر سازمان"
              value={org.id}
              onChange={(e) => go("home", undefined, Number(e.target.value))}
            >
              {data.orgs.map((o) => (
                <option key={o.id} value={o.id}>
                  {o.name} · {roles[o.role]}
                </option>
              ))}
            </select>
          </div>
          <nav>
            {nav.map(({ name, id, icon: Icon }) => (
              <button
                key={id}
                onClick={() => go(id)}
                aria-current={selected.id === id ? "page" : undefined}
              >
                <Icon size={19} />
                {name}
              </button>
            ))}
          </nav>
          {org.role === "owner" && (
            <button className="plain" onClick={() => go("create")}>
              <Plus size={16} />
              سازمان تازه
            </button>
          )}
          <div className="identity-row between">
            <div className="row">
              <span className="avatar">{user.name[0]}</span>
              <span>
                <b>{user.name}</b>
                <small className="block">{roles[org.role]}</small>
              </span>
            </div>
            <button
              className="icon"
              aria-label="خروج"
              title="خروج"
              onClick={() => void send({ action: "logout" })}
            >
              <LogOut size={18} />
            </button>
          </div>
        </aside>
        <main className="workmain">
          <header className="worktop between">
            <div className="row">
              <button className="icon mobile" aria-label="منو" onClick={() => expand(true)}>
                <Menu size={20} />
              </button>
              <small>{org.name}</small>
              <span className="muted">/</span>
              <b>{selected.name}</b>
            </div>
            <div className="row">
              <small className="desktop">{day(new Date().toISOString())}</small>
              <button
                className="icon"
                disabled={busy || query.isFetching}
                onClick={() => {
                  clear();
                  void query.refetch();
                }}
                aria-label="تازه‌سازی"
                title="تازه‌سازی"
              >
                <RefreshCw size={17} />
              </button>
            </div>
          </header>
          <div className="board" key={[org.id, view, project].join("-")}>
            {org.status && org.status !== "active" && (
              <div role="status" className="warn">
                اشتراک {statusNames[org.status]} است. تا فعال شدن اشتراک، فضای کار فقط خواندنی است.
              </div>
            )}
            {error && (
              <div className="flash between" role="alert">
                {error}
                <button
                  className="plain"
                  onClick={() => {
                    clear();
                    void query.refetch();
                  }}
                >
                  تازه‌سازی
                </button>
              </div>
            )}
            {success && (
              <div className="saved between" role="status">
                {success}
                <button className="icon" aria-label="بستن پیام" onClick={clear}>
                  <X size={14} />
                </button>
              </div>
            )}
            {data.project ? (
              <ProjectPage p={data.project} />
            ) : selected.id === "settings" ? (
              <section className="panel setup">
                <h2>تنظیمات سازمان</h2>
                <Identity org={org} send={send} busy={busy} />
              </section>
            ) : selected.id === "people" ? (
              <People />
            ) : selected.id === "templates" ? (
              <Templates />
            ) : selected.id === "plan" ? (
              <Subscription />
            ) : selected.id === "profile" ? (
              <AccountPane />
            ) : (
              <Dashboard view={selected.id} />
            )}
          </div>
        </main>
      </div>
    </WorkContext.Provider>
  );
}
