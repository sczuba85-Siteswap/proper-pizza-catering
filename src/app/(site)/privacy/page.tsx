import type { Metadata } from "next";
import { getSettings } from "@/lib/settings";

export const metadata: Metadata = { title: "Privacy Notice", alternates: { canonical: "/privacy" } };

export default async function PrivacyPage() {
  const st = await getSettings();
  return (
    <div className="mx-auto max-w-3xl px-4 py-14 sm:px-6">
      <h1 className="font-display text-5xl font-medium">Privacy notice</h1>
      <div className="mt-8 space-y-5 leading-relaxed [&_h2]:font-display [&_h2]:mt-8 [&_h2]:text-2xl">
        <p>This notice explains how {st.businessName}, {st.addressLine}, uses your personal information when you order catering or send an enquiry.</p>
        <h2>What we collect</h2>
        <p>Your name, organisation, email, phone number, delivery address, event details, order history and any dietary or allergen notes you give us. We record bank transfer references so we can match payments. We don&apos;t collect or store card details.</p>
        <h2>Why we use it</h2>
        <p>To quote for, prepare, deliver and take payment for your order, and to contact you about it. Our lawful basis is to take steps to enter into and perform a contract with you. Allergy information is used only to prepare your food safely. We don&apos;t send marketing unless you ask us to.</p>
        <h2>Who we share it with</h2>
        <p>Our delivery staff (name, phone and address only), our website host and our email provider, who process data on our behalf. We don&apos;t sell your information.</p>
        <h2>How long we keep it</h2>
        <p>Order records are kept for six years for accounting purposes. Enquiries that don&apos;t become orders are deleted after 12 months.</p>
        <h2>Your rights</h2>
        <p>You can ask to see, correct or delete your information, or object to how we use it, by emailing <a className="underline" href={`mailto:${st.email}`}>{st.email}</a>. You can also complain to the Information Commissioner&apos;s Office (ico.org.uk).</p>
      </div>
    </div>
  );
}
