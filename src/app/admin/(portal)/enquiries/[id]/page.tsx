import { notFound } from "next/navigation";
import { eq } from "drizzle-orm";
import { db, s } from "@/db";
import { ENQUIRY_STATUSES } from "@/db/schema";
import { adminAction, str } from "@/lib/admin";
import { audit, requirePermission } from "@/lib/auth";
import { ENQ_LABEL, eventTypeLabel, serviceTypeLabel } from "@/lib/order-status";
import { formatDateStr, formatLondon } from "@/lib/time";
import { Card, PageHead } from "@/components/admin/ui";

async function setStatus(fd: FormData) {
  "use server";
  const id = str(fd, "id");
  return adminAction("enquiries.manage", `/admin/enquiries/${id}`, async (u) => {
    const st = str(fd, "status");
    if (!(ENQUIRY_STATUSES as readonly string[]).includes(st)) throw new Error("Unknown status");
    await db.update(s.enquiries).set({ status: st as never }).where(eq(s.enquiries.id, id));
    await audit(u.id, "enquiry.status", "enquiry", id, { status: st }, u.trainingMode);
    return "Enquiry updated.";
  });
}

export default async function EnquiryPage({ params }: { params: Promise<{ id: string }> }) {
  await requirePermission("enquiries.manage");
  const [e] = await db.select().from(s.enquiries).where(eq(s.enquiries.id, (await params).id));
  if (!e) notFound();
  const row = (l: string, v: React.ReactNode) => v ? <div className="grid grid-cols-[180px_1fr] gap-3 border-b border-forno/8 py-2"><dt className="text-forno-soft">{l}</dt><dd className="whitespace-pre-line">{v}</dd></div> : null;
  return (
    <>
      {e.isDemo && <p className="mb-4 rounded-sm bg-crosta/40 px-4 py-2 font-semibold">TRAINING ENQUIRY: sample data.</p>}
      <PageHead title={e.name} back={{ href: "/admin/enquiries", label: "All enquiries" }}>
        <a className="btn btn-green" href={`mailto:${e.email}?subject=${encodeURIComponent("Your Proper Pizza catering quote")}`}>Email customer</a>
        <a className="btn btn-ghost" href={`tel:${e.phone}`}>Call</a>
      </PageHead>
      <div className="grid gap-6 lg:grid-cols-[1.5fr_1fr]">
        <Card>
          <dl>
            {row("Organisation", e.organisation)}{row("Email", e.email)}{row("Phone", e.phone)}
            {row("Event", eventTypeLabel(e.eventType))}{row("Service", <strong>{serviceTypeLabel(e.serviceType)}</strong>)}
            {row("Date", e.eventDate ? formatDateStr(e.eventDate) : null)}{row("Time", e.deliveryTime)}{row("People", e.guests)}
            {row("Address", e.address)}{row("Pizza estimate", e.pizzaEstimate)}
            {row("Dietary / allergens", e.dietary)}{row("Message", e.message)}{row("Received", formatLondon(e.createdAt))}
          </dl>
        </Card>
        <Card title="Status">
          <form action={setStatus} className="space-y-3"><input type="hidden" name="id" value={e.id} />
            <select name="status" defaultValue={e.status} className="input">{ENQUIRY_STATUSES.map((x) => <option key={x} value={x}>{ENQ_LABEL[x]}</option>)}</select>
            <button className="btn btn-green">Update</button>
          </form>
          <p className="mt-4 text-sm text-forno-soft">Reply to the customer by email or phone with your quote, then set the status to &ldquo;Quote sent&rdquo;.</p>
        </Card>
      </div>
    </>
  );
}
