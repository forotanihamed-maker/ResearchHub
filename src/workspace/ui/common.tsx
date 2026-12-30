"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
  type FormEvent,
} from "react";
import { X, ArrowLeft, Check } from "lucide-react";
import type { Command, Result, Snapshot, Org, Account } from "../model";
export type Space = Omit<Snapshot, "org" | "user"> & { org: Org; user: Account };
export type Send = (command: Command) => Promise<Result | undefined>;
export type SessionTools = {
  data: Space;
  send: Send;
  busy: boolean;
  error: string;
  clear: () => void;
  go: (view?: string, p?: number, o?: number) => void;
};
export const WorkContext = createContext<SessionTools | null>(null);
export function useWork() {
  const state = useContext(WorkContext);
  if (!state) throw Error("Missing work context");
  return state;
}
export const n = (num: number) => num.toLocaleString("fa-IR", { maximumFractionDigits: 2 });
export const pct = (value: number | null | undefined) => (value == null ? "—" : n(value) + "٪");
export const day = (value?: string | null) =>
  value
    ? new Date(value.length === 10 ? value + "T12:00:00" : value).toLocaleDateString("fa-IR", {
        month: "short",
        day: "numeric",
        year: "numeric",
      })
    : "بدون مهلت";
export const time = (value: string) =>
  new Date(value).toLocaleString("fa-IR", {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
export function values(e: FormEvent<HTMLFormElement>) {
  e.preventDefault();
  return Object.fromEntries(new FormData(e.currentTarget).entries()) as Record<string, string>;
}
export function Logo() {
  return (
    <span className="mark">
      <svg width="36" height="36" viewBox="0 0 40 40" aria-hidden="true">
        <rect width="40" height="40" rx="12" fill="var(--ink)" />
        <path
          d="M29 11H18a9 9 0 1 0 0 18h4a7 7 0 1 0 0-14"
          stroke="#bbed7e"
          strokeWidth="4"
          fill="none"
          strokeLinecap="round"
        />
        <circle cx="17.5" cy="20" r="3.5" fill="#fff" />
      </svg>
      مدار
    </span>
  );
}
export function Progress({ value }: { value?: number | null }) {
  return (
    <div className="meter" aria-label={"پیشرفت " + pct(value)}>
      <i style={{ width: (value ?? 0) + "%" }} />
    </div>
  );
}
export function Empty({ children }: { children: ReactNode }) {
  return <p className="empty">{children}</p>;
}
export function Alert({ message }: { message: string }) {
  return message ? (
    <p className="warn" role="alert">
      {message}
    </p>
  ) : null;
}
export function Dialog({
  title,
  close,
  children,
  error,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  error?: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const context = useContext(WorkContext);
  useEffect(() => {
    const el = ref.current;
    el?.showModal();
    return () => el?.close();
  }, []);
  return (
    <dialog
      className="sheet"
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault();
        if (!context?.busy) close();
      }}
    >
      <div className="between sheet-head">
        <h2>{title}</h2>
        <button
          type="button"
          className="icon"
          disabled={context?.busy}
          onClick={close}
          aria-label="بستن"
        >
          <X size={19} />
        </button>
      </div>
      {children}
      <Alert message={error ?? context?.error ?? ""} />
    </dialog>
  );
}
export function Submit({
  children = "ذخیره تغییرات",
  busy,
}: {
  children?: ReactNode;
  busy?: boolean;
}) {
  const context = useContext(WorkContext);
  const pending = busy ?? context?.busy;
  return (
    <button type="submit" className="primary" disabled={pending}>
      {pending ? "در حال ثبت…" : children}
      <ArrowLeft size={17} />
    </button>
  );
}
export function Palette({
  value,
  choices,
  set,
}: {
  value: string;
  choices: string[];
  set: (v: string) => void;
}) {
  return (
    <div className="row palette">
      {choices.map((color, i) => (
        <button
          type="button"
          aria-label={"رنگ " + n(i + 1)}
          key={color}
          onClick={() => set(color)}
          style={{ backgroundColor: color }}
          aria-pressed={value === color}
        >
          {value === color && <Check size={15} />}
        </button>
      ))}
    </div>
  );
}
export function options(labels: Record<string, string>) {
  return Object.entries(labels).map(([key, name]) => (
    <option key={key} value={key}>
      {name}
    </option>
  ));
}
export async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch("/api/work" + path, {
    cache: "no-store",
    ...init,
    signal: init?.signal ?? AbortSignal.timeout(30000),
  });
  const body = await res.json().catch(() => null);
  if (!res.ok || body === null) throw new Error(body?.error ?? "ارتباط با سامانه برقرار نشد.");
  return body;
}
export async function post(c: Command) {
  if (c.file instanceof File) {
    const { file, ...rest } = c;
    const data = new FormData();
    data.set("file", file);
    data.set("meta", JSON.stringify(rest));
    return api<Result>("", { method: "POST", body: data });
  }
  return api<Result>("", {
    method: "POST",
    body: JSON.stringify(c),
    headers: { "Content-Type": "application/json" },
  });
}
