"use server";
import { headers } from "next/headers";
import { z } from "zod";
import { db, s } from "@/db";
import { rateLimit } from "@/lib/ratelimit";
import { emailAdminsEnquiry, emailEnquiryAck } from "@/lib/email";
import { EVENT_TYPES, SERVICE_TYPES, eventTypeLabel, serviceTypeLabel } from "@/lib/order-status";
import { getSettings } from "@/lib/settings";
import { formatDateStr } from "@/lib/time";
import { isValidDateStr } from "@/lib/time";

const schema = z.object({
  name: z.string().trim().min(2, "Please enter your name").max(160),
  organisation: z.string().trim().max(200).optional(),
  email: z.string().trim().toLowerCase().email("Please enter a valid email address"),
  phone: z.string().trim().min(7, "Please enter a phone number").max(40).regex(/^[+\d\s()-]+$/, "Please enter a valid phone number"),
  eventType: z.enum(EVENT_TYPES.map((e) => e.value) as [string, ...string[]], { message: "Please choose an event type" }),
  serviceType: z.enum(SERVICE_TYPES.map((x) => x.value) as [string, ...string[]]).default("delivery"),
  eventDate: z.string().optional().refine((v) => !v || isValidDateStr(v), "Please enter a valid date"),
  deliveryTime: z.string().trim().max(40).optional(),
  address: z.string().trim().max(1000).optional(),
  guests: z.coerce.number().int().min(1).max(10000).optional().or(z.literal("").transform(() => undefined)),
  pizzaEstimate: z.string().trim().max(200).optional(),
  dietary: z.string().trim().max(2000).optional(),
  message: z.string().trim().max(4000).optional(),
  consent: z.literal("on", { message: "Please agree so we can use your details to reply" }),
  website: z.string().max(0).optional(), // honeypot
});

export type QuoteState = { ok: boolean; errors?: Record<string, string>; message?: string; values?: Record<string, string>; whatsappUrl?: string | null; mailtoUrl?: string | null };

export async function submitQuote(_prev: QuoteState, fd: FormData): Promise<QuoteState> {
  const raw = Object.fromEntries(fd.entries());
  const parsed = schema.safeParse(raw);
  if (!parsed.success) {
    const errors: Record<string, string> = {};
    for (const i of parsed.error.issues) errors[String(i.path[0])] ??= i.message;
    if (errors.website) return { ok: true, message: "Thanks — we'll be in touch." }; // bot
    const values = Object.fromEntries(Object.entries(raw).filter(([k, val]) => typeof val === "string" && k !== "website").map(([k, val]) => [k, String(val)]));
    return { ok: false, errors, values, message: "Please check the highlighted fields." };
  }
  const ip = ((await headers()).get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (!(await rateLimit(`quote:${ip}`, 5, 3600))) return { ok: false, message: "Too many enquiries from this connection. Please try again later or email us." };

  const d = parsed.data;
  const id = crypto.randomUUID();
  await db.insert(s.enquiries).values({
    id, name: d.name, organisation: d.organisation || null, email: d.email, phone: d.phone, eventType: d.eventType, serviceType: d.serviceType,
    eventDate: d.eventDate || null, deliveryTime: d.deliveryTime || null, address: d.address || null,
    guests: typeof d.guests === "number" ? d.guests : null, pizzaEstimate: d.pizzaEstimate || null,
    dietary: d.dietary || null, message: d.message || null,
  });
  const forEmail = { id, name: d.name, email: d.email, phone: d.phone, organisation: d.organisation || null, eventType: d.eventType, eventDate: d.eventDate || null, guests: typeof d.guests === "number" ? d.guests : null, message: d.message || null, serviceType: d.serviceType, isDemo: false };
  await Promise.all([emailAdminsEnquiry(forEmail), emailEnquiryAck(forEmail)]);
  // Ready-made message the customer sends to the shop themselves (WhatsApp or their own email app)
  const st = await getSettings();
  const lines = [
    "Catering quote request: Proper Pizza",
    `Name: ${d.name}${d.organisation ? ` (${d.organisation})` : ""}`,
    `Phone: ${d.phone}`, `Email: ${d.email}`,
    `Event: ${eventTypeLabel(d.eventType)}`, `Service: ${serviceTypeLabel(d.serviceType)}`,
    d.eventDate ? `Date: ${formatDateStr(d.eventDate)}` : "", d.deliveryTime ? `Time: ${d.deliveryTime}` : "",
    typeof d.guests === "number" ? `People: ${d.guests}` : "", d.address ? `Address: ${d.address}` : "",
    d.pizzaEstimate ? `Pizzas: ${d.pizzaEstimate}` : "", d.dietary ? `Dietary/allergies: ${d.dietary}` : "",
    d.message ? `Notes: ${d.message}` : "", `Ref: ${id.slice(0, 8).toUpperCase()}`,
  ].filter(Boolean).join("\n");
  const wa = st.mobile ? st.mobile.replace(/\D/g, "").replace(/^0/, "44") : null;
  return {
    ok: true,
    message: "We've saved your request. To make sure it reaches us straight away, send it to us now using one of the buttons below.",
    whatsappUrl: wa ? `https://wa.me/${wa}?text=${encodeURIComponent(lines)}` : null,
    mailtoUrl: st.email ? `mailto:${st.email}?subject=${encodeURIComponent(`Catering quote request: ${d.name}`)}&body=${encodeURIComponent(lines)}` : null,
  };
}
