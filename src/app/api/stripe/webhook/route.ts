import { NextResponse } from "next/server";
import { handleStripeEvent } from "@/lib/orders";
import { stripe, webhookSecret } from "@/lib/stripe";

// Stripe calls this after payment events. The signature is verified with the webhook secret,
// so only genuine Stripe events can mark an order as paid.
export async function POST(req: Request) {
  if (!process.env.STRIPE_SECRET_KEY || !process.env.STRIPE_WEBHOOK_SECRET) return NextResponse.json({ error: "Stripe not configured" }, { status: 503 });
  const sig = req.headers.get("stripe-signature");
  if (!sig) return NextResponse.json({ error: "Missing signature" }, { status: 400 });
  const body = await req.text();
  let event;
  try { event = stripe().webhooks.constructEvent(body, sig, webhookSecret()); }
  catch { return NextResponse.json({ error: "Invalid signature" }, { status: 400 }); }
  try {
    const result = await handleStripeEvent(event);
    return NextResponse.json({ received: true, result });
  } catch (e) {
    console.error("webhook processing failed", e);
    return NextResponse.json({ error: "Processing failed" }, { status: 500 }); // Stripe will retry
  }
}
