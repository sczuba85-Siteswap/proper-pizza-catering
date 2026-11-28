import { desc, eq } from "drizzle-orm";
import { db, s } from "@/db";
import { requirePermission } from "@/lib/auth";
import { formatLondon } from "@/lib/time";
import { PageHead } from "@/components/admin/ui";

export const metadata = { title: "Audit log" };

export default async function Audit() {
  await requirePermission("audit.view");
  const rows = await db.select({ a: s.auditLogs, name: s.users.name }).from(s.auditLogs).leftJoin(s.users, eq(s.auditLogs.userId, s.users.id)).orderBy(desc(s.auditLogs.createdAt)).limit(300);
  return (
    <>
      <PageHead title="Audit log" />
      <p className="mb-4 text-sm text-forno-soft">Every important action is recorded here: sign-ins, price changes, payments, refunds and account changes. The latest 300 are shown.</p>
      <div className="overflow-x-auto rounded-sm bg-white shadow-sm">
        <table className="w-full min-w-[720px] text-sm">
          <thead className="text-left text-forno-soft"><tr><th className="p-2">When</th><th className="p-2">Who</th><th className="p-2">What</th><th className="p-2">Item</th><th className="p-2">Details</th></tr></thead>
          <tbody className="divide-y divide-forno/8">
            {rows.map(({ a, name }) => (
              <tr key={a.id} className={a.isDemo ? "text-forno-soft" : ""}>
                <td className="whitespace-nowrap p-2">{formatLondon(a.createdAt)}</td><td className="p-2">{name ?? "System"}</td><td className="p-2">{a.action}{a.isDemo ? " (training)" : ""}</td>
                <td className="p-2">{a.entity}{a.entityId ? ` ${String(a.entityId).slice(0, 12)}` : ""}</td><td className="max-w-md truncate p-2 font-mono text-xs">{a.details ? JSON.stringify(a.details) : ""}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}
