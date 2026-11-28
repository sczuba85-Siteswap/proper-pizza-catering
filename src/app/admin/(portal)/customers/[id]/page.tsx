import Link from "next/link";
import { notFound } from "next/navigation";
import { desc, eq } from "drizzle-orm";
import { db, s } from "@/db";
import { requirePermission } from "@/lib/auth";
import { gbp } from "@/lib/money";
import { Card, PageHead, PaymentPill, StatusPill } from "@/components/admin/ui";

export default async function CustomerPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("customers.view");
  const id = (await params).id;
  const [c] = await db.select().from(s.customers).where(eq(s.customers.id, id));
  if (!c) notFound();
  const orders = await db.select().from(s.orders).where(eq(s.orders.customerId, id)).orderBy(desc(s.orders.deliveryStart));
  return (
    <>
      <PageHead title={c.name} back={{ href: "/admin/customers", label: "All customers" }} />
      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <Card title="Contact"><p>{c.organisation}</p><p><a className="underline" href={`tel:${c.phone}`}>{c.phone}</a></p><p><a className="underline" href={`mailto:${c.email}`}>{c.email}</a></p>
          <p className="mt-3 text-xs text-forno-soft">Only use these details to fulfil this customer&apos;s bookings.</p></Card>
        <Card title={`Orders (${orders.length})`}>
          <ul className="divide-y divide-forno/10">{orders.map((o) => (
            <li key={o.id}><Link href={`/admin/orders/${o.id}`} className="flex flex-wrap items-center justify-between gap-2 py-2.5 hover:underline">
              <span><strong>{o.reference}</strong> · {o.deliveryDate} {o.slotLabel}</span><span className="flex items-center gap-1"><StatusPill s={o.status} /><PaymentPill s={o.paymentStatus} /><span className="ml-2 tabular-nums">{gbp(o.totalPence)}</span></span>
            </Link></li>))}</ul>
        </Card>
      </div>
    </>
  );
}
