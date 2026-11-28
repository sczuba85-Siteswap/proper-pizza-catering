# Testing report

Run on 27 November 2026 against MariaDB 10.11 and Node 22, using a production build (`next build` + `next start`).

## Status key

- **Tested**: built and checked by an automated test that passed.
- **Built, needs credentials**: the code is written and tested with test data, but needs a real account or password to work live.
- **Needs the owner**: needs business information only the owner can give.

## Automated tests: 34/34 passed (`npm test`)

**Unit (16):** price totals, discounts that never go below zero, delivery fees, minimum orders, large-order approval rules, money parsing, UK postcodes and delivery zones, London summer/winter time, past dates, dates too far ahead, closed dates, notice period, cut-off time, seasonal mode dates (including the New Year wrap), order status rules, customer timeline, owner and operator permissions (including that admin management can never be granted to the operator).

**Integration with a real database (18):**
- Server prices come from the database, never the browser. Duplicate lines are merged. Draft, unknown and out-of-area items are refused.
- Slot capacity: **5 simultaneous orders for a 2-place slot → exactly 2 succeed** (row locking works). Expired unpaid holds free the slot. Closed dates and short notice are refused.
- Training orders don't count towards capacity.
- Bank transfer: unpaid order with slot hold; staff recording payment → paid, one confirmation email each; it can't be recorded twice; status steps in order.
- Large orders: wait for approval → payment details → accepted once paid.
- Refunds (bank): over-refund refused; partial then full refund.
- Ordering refuses when switched off or when bank details are missing.
- Stripe (test mode with a stand-in Stripe client): server-created session uses the stored total in GBP; **only the webhook marks the order paid**; a duplicate webhook is ignored and sends no second email; expired or failed payments are recorded and free the slot; **forged webhook signatures are rejected (400)**.
- Training isolation: training orders can't be charged, their emails are never sent, and refunds on them are simulated only.

## Browser tests: 35/35 passed (Chrome, production build)

Customer on a phone (390 px): add to basket, change quantity (total updates), checkout with event, date, live slot list, address and allergy note; delivery fee and total shown; order placed; tracking page shows bank details, reference and the anti-scam warning; quote request sent without payment.

Owner: one-time setup link refuses a wrong token, creates the owner, then switches itself off. Temporary password forces a new password. Dashboard setup checklist shows. Draft product given a size, price and photo, then published: it appears on the public menu with its price and photo, while other drafts stay hidden. Order found by search; payment recorded; accepted, then preparing; customer tracking page updates to Paid; kitchen docket shows items and the allergy warning; CSV download works; every admin page loads.

Operator: menu hides Settings, Admin accounts and Audit log. **Visiting /admin/settings, /admin/users, /admin/audit and /admin/menu directly is blocked on the server** (redirected to "Your account can't do that"). Sees orders but no refund option. Can download order details. Training mode shows only SAMPLE orders and hides real ones.

## Bugs found by testing and fixed

1. Drizzle's relational queries use `LATERAL` joins, which MariaDB doesn't support → replaced with plain queries.
2. Duplicate Stripe webhooks returned an error instead of being ignored → fixed and tested.
3. Status buttons on the order page didn't send which status was chosen → one form per button.
4. Saving a setting as "empty" failed → values are now stored wrapped.

## Not yet tested live (needs credentials or the live server)

| Feature | Status | What's needed |
|---|---|---|
| Sending real emails | Built, needs credentials | Microsoft 365 SMTP password (or Resend key) in hPanel. Until then, emails are recorded as "not configured". |
| Stripe live payments | Built, tested in test mode, switched off | Stripe account and keys, only if card payments are wanted later |
| Build and run on Hostinger | Needs deploying | GitHub connection or zip upload, then environment variables |
| Printing on the shop printer | Docket page tested on screen | Print one docket in the shop |

## Needs the owner

- Catering **prices**, sizes and descriptions for each item. All 28 items are unpriced drafts. **Never guess allergens.**
- Delivery **zone fees** and minimum orders (N3 zone is set up with no fee yet), delivery days and time slots, slot capacity.
- **Bank details** (entered in Admin → Settings, never in chat).
- Package contents and prices.
- Photos: hero, gallery and product photos (Instagram can't be reached from the build environment).
- Halal certifier's name, if certified.
- Confirm the legal business name for the privacy notice and terms.
- Read and approve the draft privacy notice, terms and allergen page.
