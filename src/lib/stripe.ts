import "server-only";
import Stripe from "stripe";

let client: Stripe | null = null;

/** Stripe is only ever used on the server. The secret key never reaches the browser. */
export function stripe(): Stripe {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) throw new Error("Stripe is not configured (STRIPE_SECRET_KEY missing).");
  if (!client) client = new Stripe(key, { appInfo: { name: "Proper Pizza Catering" } });
  return client;
}

/** For tests: inject a fake client. */
export function __setStripeForTests(fake: Stripe | null) { client = fake; }

export function webhookSecret() {
  const s = process.env.STRIPE_WEBHOOK_SECRET;
  if (!s) throw new Error("STRIPE_WEBHOOK_SECRET missing");
  return s;
}
