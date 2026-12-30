"use client";
import { useQuery } from "@tanstack/react-query";
import type { Account } from "../model";
import { plans } from "../model";
import { Alert, n, day, post, time, type Send } from "./common";

export function AcceptOwner({
  user,
  secret,
  send,
  busy,
}: {
  user: Account;
  secret: string;
  send: Send;
  busy: boolean;
}) {
  const offer = useQuery({
    queryKey: ["owner-offer", user.id],
    queryFn: async () => {
      const { offer } = await post({ action: "ownerOffer", token: secret });
      if (!offer) throw Error("دعوت یافت نشد.");
      return offer;
    },
    retry: false,
    gcTime: 0,
    refetchOnWindowFocus: false,
  });
  const data = offer.data;
  const limit = data && (data.capacity ?? plans[data.plan].seats);
  return (
    <>
      <h1>دعوت به مالکیت سازمان</h1>
      <p>
        حساب فعلی شما <bdi>{user.email}</bdi> است.
      </p>
      {offer.isError ? (
        <>
          <Alert message={offer.error.message} />
          <button className="secondary" onClick={() => void offer.refetch()}>
            بررسی دوباره
          </button>
        </>
      ) : data ? (
        <>
          <section className="step-box">
            <h2>{data.name}</h2>
            <div className="between">
              <span>اشتراک {plans[data.plan].name}</span>
              <span>{limit ? n(limit) + " جایگاه" : "ظرفیت نامحدود"}</span>
            </div>
            <div className="between">
              <span>{n(data.months)} ماه</span>
              <span>
                {data.start ? "شروع قراردادی " + day(data.start) : "شروع با پذیرش مالکیت"}
              </span>
            </div>
            <small>اعتبار لینک تا {time(data.expires_at)}</small>
          </section>
          <p>
            پس از پذیرش، مدیریت این شرکت به حساب شما واگذار می‌شود و دسترسی آماده‌سازی مدیر سامانه
            پایان می‌یابد.
          </p>
          <button
            className="primary"
            disabled={busy}
            onClick={() => void send({ action: "acceptOwner", token: secret })}
          >
            پذیرش مالکیت و ورود به سازمان
          </button>
        </>
      ) : (
        <span role="status">بررسی دعوت‌نامه…</span>
      )}
      <small>
        اگر دعوت برای حساب دیگری صادر شده، از حساب فعلی خارج شوید و با همان ایمیل وارد شوید.
      </small>
    </>
  );
}
