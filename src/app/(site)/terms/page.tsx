import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Catering Terms", alternates: { canonical: "/terms" } };

export default async function TermsPage() {
  const st = await getSettings();
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-5xl font-medium">Catering terms</h1>
      <ol className="mt-8 list-decimal space-y-4 pl-5 leading-relaxed">
        <li>Your order is confirmed once we have received payment in full and sent you a confirmation email. Large orders are confirmed by us before payment.</li>
        <li>{st.paymentMethod === "bank_transfer" ? `Please pay by bank transfer within ${st.paymentWindowHours} hours of ordering, using your order reference. If payment hasn't arrived by then, we may release your delivery slot.` : "Payment is taken by card at checkout."}</li>
        <li>Prices are shown in pounds sterling. The total, including delivery, is shown before you place your order.</li>
        <li>Please make sure someone is available to receive the delivery at the address and time chosen.</li>
        <li>To change or cancel an order, contact us as early as possible on {st.phone} or {st.email}, quoting your order reference. We&apos;ll confirm any refund in writing.</li>
        <li>You must tell us about any allergies or dietary requirements when ordering. See our allergen information.</li>
        <li>For mobile pizza oven bookings, the details agreed in your written quote apply.</li>
      </ol>
    </div>
  );
}
