# Proper Pizza Catering

The catering website, online ordering and private admin portal for **Proper Pizza, 105A Ballards Lane, Finchley Central, London N3 1XY**. Live domain: **properpizzacatering.co.uk**.

## What's in it

| Area | What it does |
|---|---|
| Public website | Home, menu (searchable), packages, events, mobile pizza oven, 6 "who we cater for" pages, 7 seasonal occasion pages, quote form, allergens, privacy, terms. Halal statement shown site-wide. SEO titles, descriptions, sitemap, robots and LocalBusiness structured data. |
| Ordering | Basket → event details → delivery date and time slot → address → dietary notes → itemised total → order. Prices are always recalculated on the server. |
| Payment | **Bank transfer** (current setting): customer gets bank details and their order reference; staff tick "Payment received". Stripe card checkout is built and tested but switched off. |
| Slots and capacity | Delivery days and time slots, maximum orders per slot, notice period, cut-off time, closed dates, delivery zones by postcode with fees and minimum orders. Overbooking is blocked even if two people order at the same moment. |
| Large orders | Orders over a set total or guest number wait for approval before the customer is asked to pay. |
| Tracking | Each order has a reference (PPC-XXXXXX) and a private tracking page that shows only the steps that apply to that order. |
| Admin portal (/admin) | Dashboard and setup checklist, orders (search, filter, CSV download), order page (approve or decline, record payment, status, notes, driver, refund), printable kitchen dockets, deliveries by day and drivers, quote enquiries, customers, menu (photos, sizes, prices, dietary labels, allergens, categories), packages, delivery slots and zones, reports, seasonal modes, settings, admin accounts, audit log, training. |
| Roles | **Owner**: everything. **Operator**: day-to-day orders, payments received, deliveries, enquiries, customers, slots, operational reports, training. The owner can grant the operator extra permissions (menu, prices, packages, sales reports, refunds). Every check runs on the server. |
| Training | 12 step-by-step lessons and a training mode with clearly labelled SAMPLE orders. Training orders never charge, email or count towards real capacity or reports. |
| Emails | Customer: order received (with bank details), awaiting confirmation, approved, declined, payment confirmed, status updates, cancelled, refunded, enquiry received. Staff: new order, new unpaid order, new enquiry, payment failure, needs approval, large booking. |

## Tech stack

- **Next.js 15** (React 19, TypeScript) for the website, admin and server logic
- **MySQL / MariaDB** with **Drizzle ORM** (migrations in `/drizzle`)
- Own authentication: bcrypt-hashed passwords, httpOnly session cookies, lockout after 5 failed attempts, forced password change for temporary passwords
- **Sharp** resizes uploaded photos (stored in the database, so they're included in database backups)
- **Nodemailer** (Microsoft 365 / any SMTP) or **Resend** for email
- **Stripe** (optional, off)
- Hosting: **Hostinger Cloud Startup** (Node.js app + MySQL)

## Run it locally

```bash
npm install
cp .env.example .env        # fill in DATABASE_URL at least
npm run migrate             # creates tables and loads the draft menu
npm run dev                 # http://localhost:3000
```
Create the first owner with `SETUP_TOKEN` set and visit `/admin/setup?token=…`, or run
`npm run admin:create -- --email you@example.com --name "Your Name" --role OWNER` (prints a one-time password).

## Deploy to Hostinger

1. **Website and database**: already created. Site `properpizzacatering.co.uk` and database `u842312304_ppcatering` on the Cloud Startup plan.
2. **Upload the code**: either connect GitHub in hPanel (Websites → properpizzacatering.co.uk → Node.js → Git) or upload the zip (Node.js → Upload archive).
3. **Build settings**: framework Next.js, Node 22, build command `npm run build`, start command `npm start`. The build applies database migrations and loads the draft menu automatically.
4. **Environment variables**: set the values from `.env.example` in hPanel. `DATABASE_URL` must use host `127.0.0.1`. Rebuild after changing them.
5. **Owner account**: visit `https://properpizzacatering.co.uk/admin/setup?token=<SETUP_TOKEN>` once.
6. **Domain**: `properpizzacatering.co.uk` is registered with Hostinger and attached to the site. SSL is issued by Hostinger automatically. Point `properpizzacatoring.co.uk` (typo domain) at the main site with a redirect.
7. **Backups**: turn on daily backups in hPanel (Cloud plans include them). The database holds all orders and photos.

## Connect email (Microsoft 365)

1. In Microsoft 365 admin centre → Users → orders@properpizzafinchley.co.uk → Mail → *Manage email apps* → tick **Authenticated SMTP**.
2. If the account uses multi-factor sign-in, create an **app password**.
3. Put the password in `SMTP_PASS` in hPanel (never in code or chat), then rebuild.
4. Admin → Settings shows "Email sending: Connected" when it works. Place a test order to check.

## Switching card payments on later (Stripe)

1. Create a Stripe account. In **test mode** copy the secret key (`sk_test_…`).
2. Stripe Dashboard → Developers → Webhooks → add endpoint `https://properpizzacatering.co.uk/api/stripe/webhook` with events `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `checkout.session.async_payment_failed`, `checkout.session.expired`, `charge.refunded`. Copy the signing secret (`whsec_…`).
3. Set `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET` in hPanel and rebuild.
4. Admin → Settings → How customers pay → Card (Stripe), and tick "Allow card payments". Test with card 4242 4242 4242 4242.
5. When happy, swap in the live keys and the live webhook secret.

Orders only become "paid" when Stripe's signed webhook says so, never because a customer reached the success page. Duplicate webhooks are ignored.

## Tests

```bash
npm test          # 34 unit + integration tests (needs a MySQL/MariaDB test database: TEST_DATABASE_URL)
```
See `TESTING.md` for the full test report, including browser tests.

## Project layout

```
src/app/(site)        public website
src/app/admin         admin portal (login, setup, portal pages)
src/app/api           price check, slots, images, Stripe webhook
src/lib               pricing, slots, orders, payments, email, auth, permissions, seasons, settings
src/db/schema.ts      database tables
drizzle/              migrations
scripts/              migrate, seed, create-admin
tests/                automated tests
```
