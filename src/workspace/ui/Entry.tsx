"use client";
import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowUpLeft,
  BriefcaseBusiness,
  Check,
  ChevronsLeft,
  Layers3,
  LockKeyhole,
  MessageSquareText,
  ShieldCheck,
} from "lucide-react";
import { Alert, Logo, Submit, post, values } from "./common";
import { sample } from "../sample";
import { statuses } from "../model";
export function Entry({
  initial,
  local,
  invited = false,
}: {
  initial: "landing" | "login" | "register";
  local: boolean;
  invited?: boolean;
}) {
  const router = useRouter();
  const cache = useQueryClient();
  const [role, selectRole] = useState("owner");
  const [screen, set] = useState(initial);
  const [error, show] = useState("");
  const [busy, wait] = useState(false);
  async function authenticate(action: string, args: Record<string, string> = {}) {
    wait(true);
    show("");
    try {
      await post({ ...args, action });
      if (window.location.pathname === "/workspace") {
        // Refresh in place so an invitation fragment survives sign-in.
        await cache.invalidateQueries({ queryKey: ["work"] });
      } else {
        cache.clear();
        router.replace("/workspace");
      }
    } catch (e) {
      show((e as Error).message);
      wait(false);
    }
  }
  const register = screen === "register";
  const change = (next: typeof initial) => {
    set(next);
    show("");
  };
  return (
    <div className="mdr entry" dir="rtl">
      <header className="between landing-nav">
        <Link href="/">
          <Logo />
        </Link>
        <div className="row">
          {screen === "landing" && (
            <Link href="/project-management" className="plain product-link">
              امکانات و طرح‌ها
            </Link>
          )}
          {screen === "landing" ? (
            <Link href="/workspace" className="plain">
              ورود
            </Link>
          ) : (
            <button className="plain" onClick={() => change("login")}>
              ورود
            </button>
          )}
          <button className="dark" onClick={() => change("register")}>
            ساخت حساب <ArrowUpLeft size={16} />
          </button>
        </div>
      </header>
      <main className="intro">
        <section className="pitch">
          {screen === "landing" ? (
            <>
              <span className="eyebrow">
                <span className="dot" /> فضای کار اختصاصی برای شرکت‌ها
              </span>
              <h1>
                از اولین وظیفه
                <br />
                تا <em>تحویل پروژه</em>
              </h1>
              <p>
                فرایند کارتان را بسازید، مسئول هر کار را مشخص کنید و فایل‌های منتخب را در فضایی
                خصوصی به مشتری تحویل دهید.
              </p>
              <div className="row">
                <button className="primary" onClick={() => change("register")}>
                  شروع رایگان <ArrowLeft size={19} />
                </button>
                {local ? (
                  <button
                    className="secondary"
                    disabled={busy}
                    onClick={() => authenticate("sample", { role })}
                  >
                    {busy ? "در حال آماده‌سازی…" : "ورود به نمونهٔ تعاملی"}
                  </button>
                ) : (
                  <button className="secondary" onClick={() => change("login")}>
                    ورود به فضای کار
                  </button>
                )}
              </div>
              {local && (
                <div className="row" style={{ marginTop: 16 }}>
                  <label className="checkbox">
                    نقش در نمونه
                    <select
                      className="fit"
                      value={role}
                      onChange={(e) => selectRole(e.target.value)}
                    >
                      <option value="owner">مالک سازمان</option>
                      <option value="admin">مدیر سازمان</option>
                      <option value="staff">کارمند</option>
                    </select>
                  </label>
                </div>
              )}
            </>
          ) : (
            <form className="stack" onSubmit={(e) => void authenticate(screen, values(e))}>
              <span className="eyebrow">
                <LockKeyhole size={15} />
                {invited ? "پیوستن به شرکت" : "فضای کاری مدار"}
              </span>
              <h2>{register ? "حساب خود را بسازید" : "خوش برگشتید"}</h2>
              <p>
                {invited
                  ? "با همان ایمیلی وارد شوید که دعوت‌نامه برای آن صادر شده است."
                  : register
                    ? "بعد از ثبت‌نام می‌توانید شرکت خود را ایجاد کنید یا با لینک دعوت عضو شوید."
                    : "با ایمیل کاری وارد شوید. پنل شما بر اساس دسترسی‌تان در هر سازمان باز می‌شود."}
              </p>
              {register && (
                <label>
                  نام و نام خانوادگی
                  <input name="name" required minLength={2} maxLength={90} autoComplete="name" />
                </label>
              )}
              <label>
                ایمیل
                <input
                  dir="ltr"
                  name="email"
                  type="email"
                  required
                  autoComplete="email"
                  placeholder="you@company.com"
                />
              </label>
              <label>
                رمز عبور
                <input
                  dir="ltr"
                  type="password"
                  name="password"
                  required
                  minLength={8}
                  autoComplete={register ? "new-password" : "current-password"}
                />
                {register && <small>حداقل ۸ نویسه و حداکثر ۷۲ بایت</small>}
              </label>
              <Submit busy={busy}>{register ? "ایجاد حساب" : "ورود"}</Submit>
              <button
                type="button"
                className="plain"
                onClick={() => change(register ? "login" : "register")}
              >
                {register ? "قبلاً ثبت‌نام کرده‌ام" : "ساخت حساب تازه"}
                <ChevronsLeft size={16} />
              </button>
              {local && !invited && (
                <button
                  type="button"
                  className="secondary"
                  disabled={busy}
                  onClick={() => authenticate("sample")}
                >
                  تجربهٔ فضای نمونه
                </button>
              )}
            </form>
          )}
          <Alert message={error} />
        </section>
        <div className="showcase">
          <div className="orbits" aria-hidden="true" />
          <div className="preview">
            <div className="between">
              <span className="row">
                <span className="swatch">
                  <BriefcaseBusiness size={22} />
                </span>
                {sample.name}
              </span>
              <small>پروژهٔ نمونه</small>
            </div>
            <div className="between">
              <h3>{sample.project}</h3>
            </div>
            <div className="tags">
              <span>
                نیازسنجی <Check size={13} />
              </span>
              <span>
                طرح اولیه <Check size={13} />
              </span>
              <b>طراحی تفصیلی</b>
            </div>
            {sample.tasks.slice(2, 5).map((t) => (
              <div className="preview-line between" key={t.title}>
                <span className="row">
                  <i className={"indicator " + t.status} />
                  {t.title}
                </span>
                <small>{statuses[t.status]}</small>
              </div>
            ))}
          </div>
          <div className="proof row">
            <span className="swatch">
              <ShieldCheck />
            </span>
            <div>
              <b>پرتال مشتری</b>
              <p>تحویل فایل و دریافت بازخورد</p>
            </div>
          </div>
        </div>
      </main>
      <footer className="row">
        <span>
          <Layers3 size={18} />
          الگوهای قابل تنظیم
        </span>
        <span>
          <ShieldCheck size={18} />
          دسترسی بر اساس نقش
        </span>
        <span>
          <MessageSquareText size={18} />
          گفت‌وگوی مستقیم با مشتری
        </span>
      </footer>
    </div>
  );
}
