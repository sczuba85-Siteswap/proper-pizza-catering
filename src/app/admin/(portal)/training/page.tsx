import Link from "next/link";
import { and, eq } from "drizzle-orm";
import { db, s } from "@/db";
import { adminAction, str } from "@/lib/admin";
import { audit, requirePermission, setTrainingMode } from "@/lib/auth";
import { createDemoData } from "@/lib/demo";
import { Card, PageHead } from "@/components/admin/ui";
import { MODULES } from "./modules";

export const metadata = { title: "Training" };

async function markDone(fd: FormData) {
  "use server";
  const key = str(fd, "key");
  await adminAction("training.view", `/admin/training#${key}`, async (u) => {
    if (!MODULES.some((m) => m.key === key)) throw new Error("Unknown lesson");
    await db.insert(s.trainingProgress).values({ userId: u.id, moduleKey: key }).onDuplicateKeyUpdate({ set: { completedAt: new Date() } });
    return "Lesson marked as done.";
  });
}
async function startPractice() {
  "use server";
  await adminAction("training.view", "/admin", async (u) => {
    const [{ n }] = await db.select({ n: s.orders.id }).from(s.orders).where(eq(s.orders.isDemo, true)).limit(1).then((r) => [{ n: r.length }]);
    if (!n || u.permissions.has("training.reset")) await createDemoData();
    await setTrainingMode(u.sessionId, true);
    await audit(u.id, "training.practice_start", null, null, null, true);
    return "Training mode is on. These are sample orders: try confirming, printing a docket and assigning a driver.";
  });
}

export default async function Training() {
  const user = await requirePermission("training.view");
  const done = new Set((await db.select().from(s.trainingProgress).where(eq(s.trainingProgress.userId, user.id))).map((r) => r.moduleKey));
  const [demoAny] = await db.select({ id: s.orders.id }).from(s.orders).where(and(eq(s.orders.isDemo, true))).limit(1);
  return (
    <>
      <PageHead title="Training" />
      <Card className="mb-6 border-l-4 border-crosta">
        <h2 className="text-lg font-semibold">Practise with sample orders</h2>
        <p className="mt-1 text-sm">Training mode shows only sample orders marked SAMPLE or TRAIN. Nothing you do there charges anyone, sends emails or books a real delivery. Switch back with <em>Exit training mode</em> at the top.</p>
        <form action={startPractice} className="mt-3"><button className="btn btn-green">{user.trainingMode ? (user.permissions.has("training.reset") ? "Reset sample orders" : "You're in training mode") : demoAny ? "Start practising" : "Create sample orders and start"}</button></form>
      </Card>
      <p className="mb-4 font-semibold">{done.size} of {MODULES.length} lessons done</p>
      <ol className="space-y-4">
        {MODULES.map((m, i) => (
          <li key={m.key} id={m.key}>
            <Card>
              <div className="flex flex-wrap items-baseline justify-between gap-2">
                <h2 className="text-lg font-semibold">{i + 1}. {m.title}</h2>
                {done.has(m.key) ? <span className="text-sm font-semibold text-basilico">Done ✓</span> : (
                  <form action={markDone}><input type="hidden" name="key" value={m.key} /><button className="text-sm underline">Mark as done</button></form>
                )}
              </div>
              <ol className="mt-3 list-decimal space-y-1.5 pl-5">{m.steps.map((st) => <li key={st}>{st}</li>)}</ol>
              {m.tip && <p className="mt-3 rounded-sm bg-farina p-2 text-sm"><strong>Tip:</strong> {m.tip}</p>}
            </Card>
          </li>
        ))}
      </ol>
      <p className="mt-6 text-sm text-forno-soft">Something not covered here? Ask the owner, and see <Link href="/admin/orders" className="underline">Orders</Link> to practise.</p>
    </>
  );
}
