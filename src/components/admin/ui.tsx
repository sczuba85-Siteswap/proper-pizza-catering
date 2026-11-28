import Link from "next/link";
import type { OrderStatus, PaymentStatus } from "@/db/schema";
import { PAYMENT_LABELS, statusLabel } from "@/lib/order-status";

export function PageHead({ title, children, back }: { title: string; children?: React.ReactNode; back?: { href: string; label: string } }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        {back && <Link href={back.href} className="text-sm text-forno-soft underline">{back.label}</Link>}
        <h1 className="font-display text-3xl font-medium sm:text-4xl">{title}</h1>
      </div>
      {children && <div className="flex flex-wrap gap-2">{children}</div>}
    </div>
  );
}

export function Card({ title, children, className = "" }: { title?: string; children: React.ReactNode; className?: string }) {
  return (
    <section className={`rounded-sm bg-white p-5 shadow-sm ${className}`}>
      {title && <h2 className="mb-4 text-lg font-semibold">{title}</h2>}
      {children}
    </section>
  );
}

const STATUS_TONE: Record<OrderStatus, string> = {
  RECEIVED: "bg-amber-100 text-amber-900", AWAITING_CONFIRMATION: "bg-orange-100 text-orange-900",
  PAYMENT_CONFIRMED: "bg-sky-100 text-sky-900", ACCEPTED: "bg-sky-100 text-sky-900", PREPARING: "bg-indigo-100 text-indigo-900",
  READY_FOR_DISPATCH: "bg-violet-100 text-violet-900", OUT_FOR_DELIVERY: "bg-violet-100 text-violet-900",
  COMPLETED: "bg-emerald-100 text-emerald-900", CANCELLED: "bg-stone-200 text-stone-700", REJECTED: "bg-stone-200 text-stone-700",
};
const SHORT: Partial<Record<OrderStatus, string>> = { RECEIVED: "Awaiting payment" };
export function StatusPill({ s }: { s: OrderStatus }) {
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${STATUS_TONE[s]}`}>{SHORT[s] ?? statusLabel(s)}</span>;
}
export function PaymentPill({ s }: { s: PaymentStatus }) {
  const tone = s === "PAID" ? "bg-emerald-100 text-emerald-900" : s === "FAILED" ? "bg-red-100 text-red-900" : s.includes("REFUND") ? "bg-stone-200 text-stone-700" : "bg-amber-100 text-amber-900";
  return <span className={`inline-block whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-semibold ${tone}`}>{PAYMENT_LABELS[s]}</span>;
}

export function Empty({ children }: { children: React.ReactNode }) {
  return <p className="rounded-sm border-2 border-dashed border-forno/15 p-8 text-center text-forno-soft">{children}</p>;
}

export function Stat({ label, value, href, tone }: { label: string; value: React.ReactNode; href?: string; tone?: "alert" }) {
  const inner = (
    <div className={`h-full rounded-sm bg-white p-4 shadow-sm ${tone === "alert" ? "ring-2 ring-pomodoro" : ""}`}>
      <p className="text-sm text-forno-soft">{label}</p>
      <p className="mt-1 text-3xl font-semibold tabular-nums">{value}</p>
    </div>
  );
  return href ? <Link href={href} className="block hover:opacity-90">{inner}</Link> : inner;
}
