import Image from "next/image";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowUpLeft,
  ClipboardCheck,
  Check,
  CheckCheck,
  ChevronDown,
  CircleCheck,
  Layers,
  ListChecks,
  PanelsTopLeft,
  UsersRound,
} from "lucide-react";
import { StructuredData } from "@/components/StructuredData";
import { publicMetadata } from "@/lib/site";
import { plans } from "@/workspace/model";
import { sample } from "@/workspace/sample";
import { Logo } from "@/workspace/ui/common";
import { ProjectDemo, Workflows } from "./examples";
import "./campaign.css";

export const dynamic = "force-dynamic";
export const generateMetadata = () => publicMetadata("/project-management");

const features = [
  { icon: ListChecks, title: "تقسیم کار", text: "مسئول و مهلت هر وظیفه" },
  { icon: Layers, title: "گردش کار دلخواه", text: "مرحله‌های متناسب با تیم" },
  { icon: ClipboardCheck, title: "تأیید وظایف", text: "بازبینی و درخواست اصلاح" },
  { icon: UsersRound, title: "پرتال مشتری", text: "تحویل فایل و دریافت نظر" },
];

const questions = [
  [
    "چطور اولین پروژه را در مدار بسازم؟",
    "با ایمیل کاری خود حساب بسازید و نام شرکت را ثبت کنید. از بخش اعضا همکارانتان را دعوت کنید. در «پروژهٔ جدید» یک الگو انتخاب کنید، عنوان و مسئولیت افراد را بنویسید و اولین وظیفه را به یکی از آن‌ها بسپارید.",
  ],
  [
    "آیا می‌توانم بدون پرداخت هزینه شروع کنم؟",
    "بله. طرح رایگان برای سه عضو داخلی، شامل مالک، در دسترس است. هر دعوت داخلی معتبر هم تا زمان پذیرش یا پایان اعتبار، یک جایگاه رزرو می‌کند. مشتریان جایگاه داخلی نمی‌گیرند.",
  ],
  [
    "آیا همهٔ کارها به تأیید مدیر نیاز دارند؟",
    "مالک یا مدیر سازمان هنگام ایجاد پروژه تعیین می‌کند که کارها پس از انجام به تأیید نیاز داشته باشند یا مستقیم تکمیل شوند. این انتخاب برای هر وظیفه هم جداگانه قابل تغییر است.",
  ],
  [
    "مشتری کدام اطلاعات پروژه را می‌بیند؟",
    "مشتری فقط به پروژه‌هایی دسترسی دارد که به آن‌ها اضافه شده است. گفتگوهای داخلی و فهرست کارها خصوصی می‌مانند. شما مشخص می‌کنید کدام فایل‌ها، مرحله‌ها و موعد تحویل نمایش داده شوند و چه زمانی از مشتری نظر بخواهید.",
  ],
  [
    "برای راه‌اندازی اختصاصی شرکت چه کار کنم؟",
    "هنگام ساخت سازمان، راه‌اندازی اختصاصی را انتخاب کنید یا بعداً از بخش «اشتراک» درخواست بدهید. می‌توانید برای تعریف واحدها و فرایندهای شرکت از تیم راه‌اندازی کمک بگیرید. هزینهٔ این خدمات جداگانه توافق می‌شود.",
  ],
];

function TeamPhoto() {
  return (
    <div className="team-art" aria-hidden="true">
      <div className="halo" />
      <span className="trajectory" />
      <svg
        className="rays"
        width="65"
        height="58"
        viewBox="0 0 65 58"
        fill="none"
        stroke="currentColor"
        strokeWidth="5"
        strokeLinecap="round"
      >
        <path d="M9 20 4 5M23 29 38 6M35 42 60 35" />
      </svg>
      <Image
        className="team-photo"
        src="/madar-team.webp"
        width={1402}
        height={1122}
        sizes="(max-width: 850px) 91vw, (max-width: 1280px) 44vw, 554px"
        alt=""
        preload
      />
      <div className="floating accepted">
        <i>
          <CheckCheck size={23} />
        </i>
        <div>
          <b>{sample.tasks[2].title}</b>
          <span>تأیید شد</span>
        </div>
      </div>
    </div>
  );
}

function Registration({ label = "شروع رایگان" }: { label?: string }) {
  return (
    <Link href="/auth/register" className="action start">
      {label}
      <ArrowLeft size={19} />
    </Link>
  );
}

export default function Campaign() {
  return (
    <div className="campaign">
      <StructuredData path="/project-management" />
      <a className="jump" href="#main">
        پرش به محتوای اصلی
      </a>
      <header className="mast wrap">
        <Link href="/" aria-label="صفحهٔ اصلی مدار">
          <Logo />
        </Link>
        <nav aria-label="معرفی مدار">
          <a href="#features">امکانات</a>
          <a href="#demo">نمونه پروژه</a>
          <a href="#workflows">کاربردها</a>
          <a href="#plans">طرح‌ها</a>
          <a href="#faq">سؤالات متداول</a>
        </nav>
        <div className="access">
          <Link href="/workspace">ورود</Link>
          <Link className="action dark" href="/auth/register">
            ساخت حساب <ArrowUpLeft size={17} />
          </Link>
        </div>
      </header>
      <main id="main">
        <section className="hero wrap" aria-labelledby="campaign-title">
          <div className="hero-copy">
            <p className="campaign-label">نرم‌افزار فارسی مدیریت پروژه</p>
            <h1 id="campaign-title">
              از اولین وظیفه
              <br />
              تا <em>تحویل به مشتری</em>
            </h1>
            <p className="lead">
              با مدار، مسئول هر کار را مشخص کنید، کارها را پیش از تحویل بررسی کنید و بازخورد مشتری
              را کنار فایل‌های پروژه ببینید.
            </p>
            <div className="actions">
              <Registration />
              <a href="#demo" className="action see-example">
                <PanelsTopLeft size={19} />
                دیدن نمونه پروژه
              </a>
            </div>
            <p className="fine">
              <CircleCheck size={17} /> رایگان برای ۳ عضو تیم <i /> بدون نیاز به کارت بانکی
            </p>
          </div>
          <TeamPhoto />
        </section>
        <section className="selling" id="features" aria-label="امکانات مدیریت پروژه در مدار">
          <div className="wrap points">
            {features.map(({ icon: Icon, title, text }) => (
              <div key={title}>
                <i>
                  <Icon strokeWidth={1.75} />
                </i>
                <div>
                  <h2>{title}</h2>
                  <p>{text}</p>
                </div>
              </div>
            ))}
          </div>
        </section>
        <ProjectDemo />
        <Workflows />
        <section className="wrap section subscriptions" id="plans" aria-labelledby="plan-heading">
          <p className="campaign-label">طرح‌های اشتراک مدار</p>
          <h2 id="plan-heading">تیم شما چند نفر است؟</h2>
          <p className="summary">
            با طرح رایگان شروع کنید. برای افزایش ظرفیت، مالک سازمان می‌تواند از بخش اشتراک درخواست
            ارتقا بدهد.
          </p>
          <div className="tiers">
            {Object.values(plans).map(({ name, seats }) => (
              <div key={name}>
                <h3>{name}</h3>
                <p>
                  {seats ? (
                    <>
                      تا <strong>{seats.toLocaleString("fa-IR")}</strong> عضو داخلی
                    </>
                  ) : (
                    "ظرفیت توافقی"
                  )}
                </p>
              </div>
            ))}
          </div>
          <p className="fine">
            <Check size={17} />
            مشتریان از ظرفیت اعضای داخلی استفاده نمی‌کنند.
          </p>
          <Registration label="ساخت فضای کار رایگان" />
        </section>
        <section className="wrap section questions" id="faq" aria-labelledby="faq-heading">
          <div>
            <p className="campaign-label">پیش از شروع</p>
            <h2 id="faq-heading">سؤالات متداول</h2>
          </div>
          <div>
            {questions.map(([question, answer]) => (
              <details key={question}>
                <summary>
                  {question}
                  <ChevronDown size={20} />
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>
        <section className="wrap closing">
          <h2>اولین پروژه‌تان را در مدار بسازید</h2>
          <Registration />
        </section>
      </main>
      <footer className="wrap">
        <Link href="/">
          <Logo />
        </Link>
        <a href="#demo">نمونه پروژه</a>
        <a href="#plans">طرح‌های اشتراک</a>
        <Link href="/workspace">ورود به فضای کار</Link>
      </footer>
    </div>
  );
}
