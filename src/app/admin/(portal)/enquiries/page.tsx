import Link from "next/link";
import { and, desc, eq } from "drizzle-orm";
import { db, s } from "@/db";
import { ENQUIRY_STATUSES } from "@/db/schema";
import { requirePermission } from "@/lib/auth";
import { ENQ_LABEL, eventTypeLabel, serviceTypeLabel } from "@/lib/order-status";
import { formatLondon } from "@/lib/time";
import { Empty, PageHead } from "@/components/admin/ui";

export const metadata = { title: "Quote enquiries" };

export default async function Enquiries({ searchParams }: { searchParams: Promise<{ status?: string }> }) {
  const user = await requirePermission("enquiries.manage");
  const sp = await searchParams;
  const conds = [eq(s.enquiries.isDemo, user.trainingMode)];
  if (sp.status && (ENQUIRY_STATUSES as readonly string[]).includes(sp.status)) conds.push(eq(s.enquiries.status, sp.status as never));
  const rows = await db.select().from(s.enquiries).where(and(...conds)).orderBy(desc(s.enquiries.createdAt)).limit(200);
  return (
    <>
      <PageHead title="Quote enquiries" />
      <nav className="mb-4 flex flex-wrap gap-2 text-sm">
        <Link href="/admin/enquiries" className="rounded-full bg-white px-3 py-1.5 shadow-sm">All</Link>
        {ENQUIRY_STATUSES.map((x) => <Link key={x} href={`/admin/enquiries?status=${x}`} className={`rounded-full px-3 py-1.5 shadow-sm ${sp.status === x ? "bg-basilico text-white" : "bg-white"}`}>{ENQ_LABEL[x]}</Link>)}
      </nav>
      {rows.length === 0 ? <Empty>No enquiries yet. Quote requests from the website appear here.</Empty> : (
        <ul className="divide-y divide-forno/10 rounded-sm bg-white shadow-sm">
          {rows.map((e) => (
            <li key={e.id}><Link href={`/admin/enquiries/${e.id}`} className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 hover:bg-farina/40">
              <span><strong>{e.name}</strong>{e.organisation ? `, ${e.organisation}` : ""}<br /><span className="text-sm text-forno-soft">{eventTypeLabel(e.eventType)} · {serviceTypeLabel(e.serviceType)}{e.eventDate ? ` · ${e.eventDate}` : ""}{e.guests ? ` · ${e.guests} people` : ""}</span></span>
              <span className="text-right text-sm"><span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${e.status === "NEW" ? "bg-pomodoro text-white" : "bg-stone-200"}`}>{ENQ_LABEL[e.status]}</span><br /><span className="text-xs text-forno-soft">{formatLondon(e.createdAt)}</span></span>
            </Link></li>
          ))}
        </ul>
      )}
    </>
  );
}
