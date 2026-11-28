import { asc, desc } from "drizzle-orm";
import { db, s } from "@/db";
import { requirePermission } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { gbp, penceToPounds } from "@/lib/money";
import { formatDateStr, londonDateStr } from "@/lib/time";
import { Card, PageHead } from "@/components/admin/ui";
import { saveBlackout, saveDiscount, saveSchedulingRules, saveSlot, saveZone } from "./actions";

export const metadata = { title: "Delivery slots" };
const DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"];

export default async function Schedule() {
  const user = await requirePermission("schedule.manage");
  const st = await getSettings();
  const slots = await db.select().from(s.deliverySlots).orderBy(asc(s.deliverySlots.dayOfWeek), asc(s.deliverySlots.startTime));
  const black = (await db.select().from(s.blackoutDates).orderBy(asc(s.blackoutDates.date))).filter((b) => String(b.date) >= londonDateStr());
  const zones = await db.select().from(s.deliveryZones).orderBy(asc(s.deliveryZones.sortOrder));
  const codes = await db.select().from(s.discountCodes).orderBy(desc(s.discountCodes.active));
  const canPrice = user.permissions.has("pricing.manage");
  return (
    <>
      <PageHead title="Delivery slots and zones" />
      <div className="grid gap-6 xl:grid-cols-2">
        <Card title="Booking rules">
          <form action={saveSchedulingRules} className="grid gap-3 sm:grid-cols-3">
            <div className="field"><label htmlFor="mah">Minimum notice (hours)</label><input id="mah" name="minAdvanceHours" type="number" defaultValue={st.minAdvanceHours} className="input" /></div>
            <div className="field"><label htmlFor="cut">Cut-off the day before</label><input id="cut" name="cutoffTime" placeholder="e.g. 15:00" defaultValue={st.cutoffTime ?? ""} className="input" /></div>
            <div className="field"><label htmlFor="mda">Book up to (days ahead)</label><input id="mda" name="maxDaysAhead" type="number" defaultValue={st.maxDaysAhead} className="input" /></div>
            <button className="btn btn-green sm:col-span-3 sm:justify-self-start">Save rules</button>
          </form>
        </Card>
        <Card title="Closed dates">
          <ul className="mb-3 space-y-1 text-sm">{black.length === 0 && <li className="text-forno-soft">No closed dates coming up.</li>}{black.map((b) => <li key={b.id} className="flex items-center justify-between gap-2"><span>{formatDateStr(String(b.date))}{b.reason ? ` (${b.reason})` : ""}</span><form action={saveBlackout}><input type="hidden" name="id" value={b.id} /><button className="underline">Reopen</button></form></li>)}</ul>
          <form action={saveBlackout} className="grid gap-2 sm:grid-cols-[1fr_1fr_auto]"><input name="date" type="date" className="input" aria-label="Date to close" required /><input name="reason" placeholder="Reason (optional)" className="input" aria-label="Reason" /><button className="btn btn-ghost">Close date</button></form>
        </Card>
      </div>

      <Card title="Delivery time slots" className="mt-6">
        <p className="mb-3 text-sm text-forno-soft">Capacity is how many catering orders you can deliver in that slot. Customers can&apos;t book a full slot.</p>
        {DAYS.map((d, di) => {
          const list = slots.filter((x) => x.dayOfWeek === di);
          if (!list.length) return null;
          return (
            <div key={d} className="mb-3">
              <h3 className="font-semibold">{d}</h3>
              {list.map((x) => (
                <form key={x.id} action={saveSlot} className="mt-1 grid grid-cols-2 gap-2 sm:grid-cols-[100px_100px_120px_auto_auto_auto] sm:items-center">
                  <input type="hidden" name="id" value={x.id} /><input type="hidden" name="dayOfWeek" value={x.dayOfWeek} />
                  <input name="startTime" defaultValue={x.startTime} className="input" aria-label="Start" /><input name="endTime" defaultValue={x.endTime} className="input" aria-label="End" />
                  <label className="flex items-center gap-1 text-sm">Max <input name="capacity" type="number" min={1} defaultValue={x.capacity} className="input !w-16" /></label>
                  <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked={x.active} className="accent-basilico" /> On</label>
                  <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="remove" className="accent-pomodoro" /> Remove</label>
                  <button className="btn btn-ghost !min-h-9">Save</button>
                </form>
              ))}
            </div>
          );
        })}
        <form action={saveSlot} className="mt-4 space-y-3 border-t border-forno/10 pt-4">
          <p className="font-semibold">Add a slot</p>
          <div className="flex flex-wrap gap-3">{DAYS.map((d, i) => <label key={d} className="flex items-center gap-1.5 text-sm"><input type="checkbox" name="days" value={i} className="accent-basilico" />{d.slice(0, 3)}</label>)}</div>
          <div className="flex flex-wrap gap-2"><input name="startTime" placeholder="11:30" className="input !w-28" aria-label="Start time" required /><input name="endTime" placeholder="12:30" className="input !w-28" aria-label="End time" required /><input name="capacity" type="number" min={1} defaultValue={2} className="input !w-24" aria-label="Capacity" /><button className="btn btn-green">Add slot</button></div>
        </form>
      </Card>

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <Card title="Delivery zones and fees">
          {!canPrice && <p className="mb-2 text-sm text-forno-soft">Only the owner can change zones and fees.</p>}
          <ul className="space-y-3">
            {zones.map((z) => (
              <li key={z.id}>
                <form action={saveZone} className="grid gap-2 sm:grid-cols-2">
                  <input type="hidden" name="id" value={z.id} />
                  <input name="name" defaultValue={z.name} className="input" aria-label="Zone name" disabled={!canPrice} />
                  <input name="postcodes" defaultValue={z.postcodes} className="input" aria-label="Postcode areas" disabled={!canPrice} />
                  <input name="fee" defaultValue={penceToPounds(z.feePence)} placeholder="Delivery fee £" className="input" aria-label="Delivery fee" disabled={!canPrice} />
                  <input name="minOrder" defaultValue={penceToPounds(z.minOrderPence)} placeholder="Minimum order £ (optional)" className="input" aria-label="Minimum order" disabled={!canPrice} />
                  <div className="flex items-center gap-4 sm:col-span-2">
                    <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="active" defaultChecked={z.active} className="accent-basilico" disabled={!canPrice} /> Active</label>
                    {z.feePence === null && <span className="text-sm font-semibold text-pomodoro">Set a fee to take bookings here</span>}
                    {canPrice && <button className="btn btn-ghost !min-h-9">Save</button>}
                  </div>
                </form>
              </li>
            ))}
          </ul>
          {canPrice && (
            <form action={saveZone} className="mt-4 grid gap-2 border-t border-forno/10 pt-4 sm:grid-cols-2">
              <input name="name" placeholder="Zone name, e.g. Finchley & Hendon" className="input" required aria-label="New zone name" />
              <input name="postcodes" placeholder="Postcode areas, e.g. N3, N2, N12, NW4" className="input" required aria-label="New zone postcodes" />
              <input name="fee" placeholder="Delivery fee £" className="input" aria-label="New zone fee" />
              <input name="minOrder" placeholder="Minimum order £ (optional)" className="input" aria-label="New zone minimum" />
              <button className="btn btn-green sm:col-span-2 sm:justify-self-start">Add zone</button>
            </form>
          )}
        </Card>
        {canPrice && (
          <Card title="Discount codes">
            <ul className="mb-3 space-y-1 text-sm">{codes.length === 0 && <li className="text-forno-soft">No codes yet.</li>}{codes.map((c) => <li key={c.id} className="flex items-center justify-between gap-2"><span><strong>{c.code}</strong>: {c.percentOff ? `${c.percentOff}% off` : gbp(c.amountOffPence)}{c.minOrderPence ? `, min ${gbp(c.minOrderPence)}` : ""} · used {c.uses}{c.maxUses ? `/${c.maxUses}` : ""}{c.validTo ? ` · until ${c.validTo.toISOString().slice(0, 10)}` : ""}</span><form action={saveDiscount}><input type="hidden" name="id" value={c.id} /><input type="hidden" name="active" value={c.active ? "" : "on"} /><button className="underline">{c.active ? "Switch off" : "Switch on"}</button></form></li>)}</ul>
            <form action={saveDiscount} className="grid gap-2 sm:grid-cols-3">
              <input name="code" placeholder="CODE" className="input uppercase" aria-label="Code" required />
              <input name="percent" type="number" placeholder="% off" className="input" aria-label="Percent off" />
              <input name="amount" placeholder="or £ off" className="input" aria-label="Amount off" />
              <input name="minOrder" placeholder="Min order £" className="input" aria-label="Minimum order" />
              <input name="maxUses" type="number" placeholder="Max uses" className="input" aria-label="Maximum uses" />
              <input name="validTo" type="date" className="input" aria-label="Valid until" />
              <button className="btn btn-green sm:col-span-3 sm:justify-self-start">Create code</button>
            </form>
          </Card>
        )}
      </div>
    </>
  );
}
