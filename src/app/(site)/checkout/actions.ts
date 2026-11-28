"use server";
import { headers } from "next/headers";
import { checkoutSchema, CheckoutError, createCheckoutSession, createOrder, loadOrder, toEmailOrder } from "@/lib/orders";
import { rateLimit } from "@/lib/ratelimit";
import { emailAdmins, emailCustomer } from "@/lib/email";
import { audit } from "@/lib/auth";
import { getSettings } from "@/lib/settings";

export type PlaceOrderResult =
  | { ok: true; redirect: string }
  | { ok: false; errors: string[]; fieldErrors?: Record<string, string> };

export async function placeOrder(input: unknown): Promise<PlaceOrderResult> {
  const ip = ((await headers()).get("x-forwarded-for") ?? "local").split(",")[0].trim();
  if (!(await rateLimit(`checkout:${ip}`, 15, 3600))) return { ok: false, errors: ["Too many attempts. Please wait a few minutes and try again."] };

  const parsed = checkoutSchema.safeParse(input);
  if (!parsed.success) {
    const fieldErrors: Record<string, string> = {};
    for (const i of parsed.error.issues) fieldErrors[String(i.path[0])] ??= i.message;
    return { ok: false, errors: ["Please check the highlighted details."], fieldErrors };
  }
  try {
    const { orderId, manual } = await createOrder(parsed.data);
    const o = (await loadOrder(orderId))!;
    if (manual) {
      await emailCustomer("awaiting_confirmation", toEmailOrder(o));
      await emailAdmins("manual_confirmation", toEmailOrder(o));
      return { ok: true, redirect: `/track/${o.trackingToken}?new=1` };
    }
    await emailCustomer("order_received", toEmailOrder(o));
    if ((await getSettings()).paymentMethod === "bank_transfer") {
      await emailAdmins("new_unpaid", toEmailOrder(o));
      return { ok: true, redirect: `/track/${o.trackingToken}?new=1` };
    }
    const url = await createCheckoutSession(orderId);
    return { ok: true, redirect: url };
  } catch (e) {
    if (e instanceof CheckoutError) return { ok: false, errors: e.errors };
    console.error("checkout failed", e);
    await audit(null, "checkout.error", null, null, { message: (e as Error).message });
    return { ok: false, errors: ["Something went wrong creating your order. You have not been charged. Please try again, or request a quote."] };
  }
}
