import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { db, s } from "@/db";
import { getSettings, type Settings } from "./settings";
import { gbp } from "./money";
import { formatDateStr } from "./time";
import { statusLabel } from "./order-status";

type SendArgs = { to: string | string[]; subject: string; html: string; text: string; template: string; orderId?: string | null; isDemo?: boolean };

export function emailTransportName(): "smtp" | "resend" | "log" | "not configured" {
  if (process.env.EMAIL_TRANSPORT === "log") return "log";
  if (process.env.RESEND_API_KEY) return "resend";
  if (process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS) return "smtp";
  return "not configured";
}

let transporter: Transporter | null = null;
function smtp() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT ?? 465);
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST, port, secure: port === 465,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

/** Sends an email and records the result. Never throws. Training/demo emails are never sent. */
export async function sendEmail(a: SendArgs): Promise<string> {
  const recipients = (Array.isArray(a.to) ? a.to : [a.to]).filter(Boolean);
  if (!recipients.length) return "no_recipient";
  const log = async (status: string, error?: string) => {
    for (const to of recipients)
      await db.insert(s.emailLogs).values({ to, subject: a.subject, template: a.template, status, error: error ?? null, orderId: a.orderId ?? null }).catch(() => {});
    return status;
  };
  if (a.isDemo) return log("skipped_demo");
  const mode = emailTransportName();
  const from = process.env.EMAIL_FROM ?? "Proper Pizza Catering <orders@properpizzafinchley.co.uk>";
  try {
    if (mode === "not configured") return log("not_configured");
    if (mode === "log") return log("logged");
    if (mode === "resend") {
      const r = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: { Authorization: `Bearer ${process.env.RESEND_API_KEY}`, "Content-Type": "application/json" },
        body: JSON.stringify({ from, to: recipients, subject: a.subject, html: a.html, text: a.text, reply_to: process.env.EMAIL_REPLY_TO }),
      });
      if (!r.ok) return log("failed", `Resend ${r.status}: ${(await r.text()).slice(0, 500)}`);
      return log("sent");
    }
    await smtp().sendMail({ from, to: recipients, subject: a.subject, html: a.html, text: a.text, replyTo: process.env.EMAIL_REPLY_TO });
    return log("sent");
  } catch (e) {
    return log("failed", e instanceof Error ? e.message : String(e));
  }
}

// ───────────── Templates ─────────────

const esc = (v: unknown) => String(v ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);

export function siteUrl() { return (process.env.SITE_URL ?? "http://localhost:3000").replace(/\/$/, ""); }

function layout(title: string, body: string, footer: string) {
  return `<!doctype html><html><body style="margin:0;background:#f7f1e6;font-family:Georgia,serif;color:#2b2b2b">
<table width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:24px">
<table width="600" cellpadding="0" cellspacing="0" style="max-width:600px;background:#fffdf8;border-top:6px solid #b3261e">
<tr><td style="padding:28px 32px 8px"><div style="font-size:13px;letter-spacing:3px;color:#1f5133;text-transform:uppercase">Proper Pizza Catering</div>
<h1 style="font-weight:normal;font-size:26px;margin:8px 0 0">${esc(title)}</h1></td></tr>
<tr><td style="padding:8px 32px 24px;font-family:Arial,sans-serif;font-size:15px;line-height:1.55">${body}</td></tr>
<tr><td style="padding:16px 32px;background:#1f5133;color:#f7f1e6;font-family:Arial,sans-serif;font-size:12px">${footer}</td></tr>
</table></td></tr></table></body></html>`;
}

type OrderForEmail = {
  id: string; reference: string; trackingToken: string; status: string; isDemo: boolean;
  deliveryDate: string; slotLabel: string; addressLine1: string; addressLine2: string | null; town: string; postcode: string;
  subtotalPence: number; deliveryFeePence: number; discountPence: number; totalPence: number;
  dietaryNotes: string | null; orderNotes: string | null; eventType: string; guests: number | null;
  customer: { name: string; email: string; phone: string; organisation: string | null };
  items: { name: string; optionName: string | null; quantity: number; unitPricePence: number; lineTotalPence: number }[];
};

function itemsTable(o: OrderForEmail) {
  const rows = o.items.map((i) => `<tr><td style="padding:6px 0;border-bottom:1px solid #eee">${i.quantity} × ${esc(i.name)}${i.optionName ? ` <span style="color:#777">(${esc(i.optionName)})</span>` : ""}</td><td align="right" style="border-bottom:1px solid #eee">${gbp(i.lineTotalPence)}</td></tr>`).join("");
  const r = (l: string, v: string, b = false) => `<tr><td style="padding:4px 0;${b ? "font-weight:bold" : ""}">${l}</td><td align="right" style="${b ? "font-weight:bold" : ""}">${v}</td></tr>`;
  return `<table width="100%" cellpadding="0" cellspacing="0" style="margin:12px 0">${rows}
${r("Subtotal", gbp(o.subtotalPence))}${o.discountPence ? r("Discount", "−" + gbp(o.discountPence)) : ""}${r("Delivery", gbp(o.deliveryFeePence))}${r("Total", gbp(o.totalPence), true)}</table>`;
}

function deliveryBlock(o: OrderForEmail) {
  return `<p><strong>Delivery:</strong> ${esc(formatDateStr(o.deliveryDate))}, ${esc(o.slotLabel)}<br>${esc(o.addressLine1)}${o.addressLine2 ? ", " + esc(o.addressLine2) : ""}, ${esc(o.town)} ${esc(o.postcode)}</p>`;
}

async function footer() {
  const st = await getSettings();
  return `${esc(st.businessName)} · ${esc(st.addressLine)}${st.phone ? " · " + esc(st.phone) : ""}${st.email ? " · " + esc(st.email) : ""}`;
}

const trackLink = (o: OrderForEmail) => `${siteUrl()}/track/${o.trackingToken}`;

function bankBlock(st: Settings, o: OrderForEmail) {
  const b = st.bankDetails;
  if (!b) return `<p>We'll send you our bank details separately.</p>`;
  return `<table cellpadding="0" cellspacing="0" style="margin:14px 0;border:2px solid #1f5133;width:100%"><tr><td style="padding:14px 16px">
<strong>Pay by bank transfer</strong><br>
Amount: <strong>${gbp(o.totalPence)}</strong><br>
Account name: ${esc(b.accountName)}<br>Sort code: ${esc(b.sortCode)}<br>Account number: ${esc(b.accountNumber)}${b.bankName ? `<br>Bank: ${esc(b.bankName)}` : ""}<br>
Payment reference: <strong>${o.reference}</strong></td></tr></table>
<p style="font-size:13px;color:#5d5650">Please pay within ${st.paymentWindowHours} hours to keep your delivery slot. <strong>We will never change our bank details by email.</strong> If you get a message asking you to pay a different account, call us on ${esc(st.phone ?? "")} first.</p>`;
}

export type CustomerTemplate = "order_received" | "awaiting_confirmation" | "payment_confirmed" | "booking_approved" | "booking_rejected" | "status_update" | "cancelled" | "refunded";

export async function emailCustomer(tpl: CustomerTemplate, o: OrderForEmail, extra: { note?: string; amountPence?: number } = {}) {
  const first = esc(o.customer.name.split(" ")[0]);
  const track = `<p><a href="${trackLink(o)}" style="display:inline-block;background:#b3261e;color:#fff;padding:12px 20px;text-decoration:none;border-radius:4px">Track your order</a></p>`;
  let subject = "", title = "", body = "";
  switch (tpl) {
    case "order_received": {
      const st = await getSettings();
      subject = `We've received your catering order ${o.reference}`; title = "Order received";
      body = st.paymentMethod === "bank_transfer"
        ? `<p>Hi ${first},</p><p>Thanks for your order <strong>${o.reference}</strong>. Your order is confirmed once we receive your bank transfer.</p>${bankBlock(st, o)}${deliveryBlock(o)}${itemsTable(o)}${track}`
        : `<p>Hi ${first},</p><p>Thanks for your order <strong>${o.reference}</strong>. Please complete payment to secure your delivery slot. Your order is confirmed once payment is received.</p>${deliveryBlock(o)}${itemsTable(o)}${track}`;
      break;
    }
    case "awaiting_confirmation":
      subject = `Your catering request ${o.reference} is being reviewed`; title = "We're checking your booking";
      body = `<p>Hi ${first},</p><p>Thanks for your order <strong>${o.reference}</strong>. Because of its size, our team will review it and confirm availability before you pay. You have not been charged.</p>${deliveryBlock(o)}${itemsTable(o)}${track}`; break;
    case "payment_confirmed":
      subject = `Payment received — order ${o.reference}`; title = "Payment confirmed";
      body = `<p>Hi ${first},</p><p>We've received your payment <strong>${o.reference}</strong>. Thank you! Your booking is confirmed.</p>${deliveryBlock(o)}${itemsTable(o)}${track}`; break;
    case "booking_approved": {
      const st = await getSettings();
      subject = `Good news: order ${o.reference} is approved`; title = "Your booking is approved";
      body = st.paymentMethod === "bank_transfer"
        ? `<p>Hi ${first},</p><p>We can fulfil your order <strong>${o.reference}</strong>. Please pay by bank transfer to confirm it.</p>${extra.note ? `<p>${esc(extra.note)}</p>` : ""}${bankBlock(st, o)}${deliveryBlock(o)}${itemsTable(o)}${track}`
        : `<p>Hi ${first},</p><p>We can fulfil your order <strong>${o.reference}</strong>. Please pay securely online to confirm it.</p>${extra.note ? `<p>${esc(extra.note)}</p>` : ""}${deliveryBlock(o)}${itemsTable(o)}<p><a href="${trackLink(o)}" style="display:inline-block;background:#b3261e;color:#fff;padding:12px 20px;text-decoration:none;border-radius:4px">Pay now</a></p>`;
      break;
    }
    case "booking_rejected":
      subject = `About your catering request ${o.reference}`; title = "We can't take this booking";
      body = `<p>Hi ${first},</p><p>Sorry — we're unable to accept order <strong>${o.reference}</strong> as requested. You have not been charged.</p>${extra.note ? `<p>${esc(extra.note)}</p>` : ""}<p>Reply to this email and we'll try to help with another date or option.</p>`; break;
    case "status_update":
      subject = `Order ${o.reference}: ${statusLabel(o.status as never)}`; title = statusLabel(o.status as never);
      body = `<p>Hi ${first},</p><p>Your order <strong>${o.reference}</strong> is now: <strong>${esc(statusLabel(o.status as never))}</strong>.</p>${extra.note ? `<p>${esc(extra.note)}</p>` : ""}${deliveryBlock(o)}${track}`; break;
    case "cancelled":
      subject = `Order ${o.reference} has been cancelled`; title = "Order cancelled";
      body = `<p>Hi ${first},</p><p>Your order <strong>${o.reference}</strong> has been cancelled.</p>${extra.note ? `<p>${esc(extra.note)}</p>` : ""}<p>If you paid, any refund will be confirmed in a separate email.</p>`; break;
    case "refunded":
      subject = `Refund issued — order ${o.reference}`; title = "Refund issued";
      body = `<p>Hi ${first},</p><p>We've issued a refund of <strong>${gbp(extra.amountPence ?? 0)}</strong> for order <strong>${o.reference}</strong>. </p>`; break;
  }
  const text = `${title}\n\nOrder ${o.reference}\nDelivery: ${formatDateStr(o.deliveryDate)}, ${o.slotLabel}\nTotal: ${gbp(o.totalPence)}\nTrack: ${trackLink(o)}\n${extra.note ?? ""}`;
  return sendEmail({ to: o.customer.email, subject, html: layout(title, body, await footer()), text, template: `customer.${tpl}`, orderId: o.id, isDemo: o.isDemo });
}

export type AdminTemplate = "new_order" | "new_unpaid" | "payment_failed" | "manual_confirmation" | "large_booking";

export async function emailAdmins(tpl: AdminTemplate, o: OrderForEmail, extra: { note?: string } = {}) {
  const st = await getSettings();
  const to = st.adminNotifyEmails.length ? st.adminNotifyEmails : (process.env.ADMIN_NOTIFY_EMAIL ? [process.env.ADMIN_NOTIFY_EMAIL] : []);
  const link = `${siteUrl()}/admin/orders/${o.id}`;
  const titles: Record<AdminTemplate, string> = {
    new_order: `Paid catering order ${o.reference}`,
    new_unpaid: `New order ${o.reference}: awaiting bank transfer`,
    payment_failed: `Payment failed — ${o.reference}`,
    manual_confirmation: `Order ${o.reference} needs your confirmation`,
    large_booking: `Upcoming large booking — ${o.reference}`,
  };
  const body = `<p><strong>${esc(o.customer.name)}</strong>${o.customer.organisation ? ` (${esc(o.customer.organisation)})` : ""} · ${esc(o.customer.phone)} · ${esc(o.customer.email)}</p>
<p>Event: ${esc(o.eventType)}${o.guests ? ` · ${o.guests} guests` : ""}</p>${deliveryBlock(o)}${itemsTable(o)}
${o.dietaryNotes ? `<p><strong>Dietary/allergens:</strong> ${esc(o.dietaryNotes)}</p>` : ""}${extra.note ? `<p>${esc(extra.note)}</p>` : ""}
<p><a href="${link}">Open in admin</a></p>`;
  return sendEmail({ to, subject: titles[tpl], html: layout(titles[tpl], body, await footer()), text: `${titles[tpl]}\n${link}`, template: `admin.${tpl}`, orderId: o.id, isDemo: o.isDemo });
}

export async function emailAdminsEnquiry(e: { name: string; email: string; phone: string; organisation: string | null; eventType: string; serviceType?: string; eventDate: string | null; guests: number | null; message: string | null; id: string; isDemo: boolean }) {
  const st = await getSettings();
  const to = st.adminNotifyEmails.length ? st.adminNotifyEmails : (process.env.ADMIN_NOTIFY_EMAIL ? [process.env.ADMIN_NOTIFY_EMAIL] : []);
  const title = `New quote enquiry — ${e.name}`;
  const body = `<p><strong>${esc(e.name)}</strong>${e.organisation ? ` (${esc(e.organisation)})` : ""}<br>${esc(e.email)} · ${esc(e.phone)}</p>
<p>${esc(e.eventType)}${e.serviceType === "mobile_oven" ? " · <strong>MOBILE PIZZA OVEN</strong>" : ""}${e.eventDate ? ` on ${esc(formatDateStr(e.eventDate))}` : ""}${e.guests ? ` · ${e.guests} people` : ""}</p>${e.message ? `<p>${esc(e.message)}</p>` : ""}
<p><a href="${siteUrl()}/admin/enquiries/${e.id}">Open in admin</a></p>`;
  return sendEmail({ to, subject: title, html: layout(title, body, await footer()), text: `${title}\n${siteUrl()}/admin/enquiries/${e.id}`, template: "admin.new_enquiry", isDemo: e.isDemo });
}

export async function emailEnquiryAck(e: { name: string; email: string; isDemo: boolean }) {
  const title = "Thanks for your enquiry";
  const body = `<p>Hi ${esc(e.name.split(" ")[0])},</p><p>We've received your catering enquiry and will be in touch with a quote. No payment has been taken.</p>`;
  return sendEmail({ to: e.email, subject: "We've received your catering enquiry", html: layout(title, body, await footer()), text: `${title}\nWe'll be in touch with a quote.`, template: "customer.enquiry_ack", isDemo: e.isDemo });
}

export type { OrderForEmail };
