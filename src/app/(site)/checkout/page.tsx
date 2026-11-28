import type { Metadata } from "next";
import { getSettings, onlineOrderingOpen } from "@/lib/settings";
import { activeWeekdays } from "@/lib/slots";
import { addDays, londonDateStr } from "@/lib/time";
import { CheckoutForm } from "./checkout-form";

export const metadata: Metadata = { title: "Checkout", robots: { index: false } };

export default async function CheckoutPage() {
  const st = await getSettings();
  const days = await activeWeekdays();
  const today = londonDateStr();
  const open = onlineOrderingOpen(st);
  return (
    <div className="mx-auto max-w-6xl px-4 py-12 sm:px-6">
      <h1 className="font-display text-5xl font-medium">Checkout</h1>
      <CheckoutForm open={open} minDate={today} maxDate={addDays(today, st.maxDaysAhead)} weekdays={days} minAdvanceHours={st.minAdvanceHours} bank={st.paymentMethod === "bank_transfer"} paymentWindowHours={st.paymentWindowHours} />
    </div>
  );
}
