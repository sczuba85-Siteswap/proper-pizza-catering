import { asc } from "drizzle-orm";
import { db, s } from "@/db";
import { adminAction, str } from "@/lib/admin";
import { audit, requirePermission } from "@/lib/auth";
import { getSettings, saveSettings } from "@/lib/settings";
import { activeSeason, SEASONS, type SeasonKey, type SeasonSettings } from "@/lib/seasons";
import { isValidDateStr } from "@/lib/time";
import { Motif } from "@/components/seasonal";
import { Card, PageHead } from "@/components/admin/ui";

export const metadata = { title: "Seasonal modes" };

async function saveSeasons(fd: FormData) {
  "use server";
  await adminAction("menu.manage", "/admin/seasons", async (u) => {
    const mode = str(fd, "mode");
    if (!["off", "auto", ...SEASONS.map((x) => x.key)].includes(mode)) throw new Error("Choose a mode.");
    const overrides: SeasonSettings["overrides"] = {};
    for (const d of SEASONS) {
      const start = str(fd, `${d.key}_start`), end = str(fd, `${d.key}_end`);
      if ((start && !isValidDateStr(start)) || (end && !isValidDateStr(end))) throw new Error(`Check the dates for ${d.name}.`);
      if ((start && !end) || (!start && end)) throw new Error(`${d.name}: enter both a start and an end date, or neither.`);
      if (start && end && end < start) throw new Error(`${d.name}: the end date is before the start date.`);
      overrides[d.key] = { start: start || null, end: end || null, headline: str(fd, `${d.key}_headline`).slice(0, 120) || null, banner: str(fd, `${d.key}_banner`).slice(0, 160) || null, packageSlug: str(fd, `${d.key}_package`) || null, animation: fd.get(`${d.key}_animation`) === "on" };
    }
    const value: SeasonSettings = { mode: mode as SeasonSettings["mode"], overrides };
    await saveSettings({ seasons: value });
    await audit(u.id, "settings.seasons", "settings", null, { mode });
    return "Seasonal settings saved.";
  });
}

export default async function SeasonsAdmin() {
  await requirePermission("menu.manage");
  const st = await getSettings();
  const now = activeSeason(st.seasons);
  const pk = await db.select({ slug: s.packages.slug, name: s.packages.name, active: s.packages.active }).from(s.packages).orderBy(asc(s.packages.sortOrder));
  return (
    <>
      <PageHead title="Seasonal modes" />
      <p className="mb-5 max-w-2xl text-sm text-forno-soft">Seasonal modes add a banner, seasonal decorations and a featured section to the website. The look stays the same. Showing now: <strong>{now ? now.name : "no season"}</strong>.</p>
      <form action={saveSeasons} className="space-y-5">
        <Card title="How seasons switch on">
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {[{ v: "auto", t: "Automatic", d: "Each season shows between its dates" }, { v: "off", t: "Off", d: "No seasonal touches" },
              ...SEASONS.map((x) => ({ v: x.key, t: `Always show ${x.name}`, d: "Ignores the dates" }))].map((m) => (
              <label key={m.v} className="flex items-start gap-2 rounded-sm border-2 border-forno/15 p-3 has-[:checked]:border-basilico has-[:checked]:bg-basilico-soft">
                <input type="radio" name="mode" value={m.v} defaultChecked={st.seasons.mode === m.v} className="mt-1 accent-basilico" />
                <span><strong>{m.t}</strong><br /><span className="text-sm text-forno-soft">{m.d}</span></span>
              </label>
            ))}
          </div>
        </Card>
        {SEASONS.map((d) => {
          const o = st.seasons.overrides[d.key as SeasonKey] ?? {};
          return (
            <Card key={d.key}>
              <div className="mb-3 flex items-center gap-3"><Motif kind={d.motif} color={d.accent} className="h-8 w-8" /><h2 className="text-lg font-semibold">{d.name}</h2>
                <span className="text-sm text-forno-soft">{d.defaultWindow ? `Default: ${d.defaultWindow.start} to ${d.defaultWindow.end} every year` : "Dates change every year. Set them below."}</span></div>
              <div className="grid gap-3 md:grid-cols-2">
                <div className="field"><label>Start date</label><input type="date" name={`${d.key}_start`} defaultValue={o.start ?? ""} className="input" /></div>
                <div className="field"><label>End date</label><input type="date" name={`${d.key}_end`} defaultValue={o.end ?? ""} className="input" /></div>
                <div className="field"><label>Banner text</label><input name={`${d.key}_banner`} defaultValue={o.banner ?? ""} placeholder={d.banner} className="input" /></div>
                <div className="field"><label>Headline</label><input name={`${d.key}_headline`} defaultValue={o.headline ?? ""} placeholder={d.headline} className="input" /></div>
                <label className="flex items-center gap-3 self-end rounded-sm border-2 border-forno/15 p-3 has-[:checked]:border-basilico has-[:checked]:bg-basilico-soft">
                  <input type="checkbox" name={`${d.key}_animation`} defaultChecked={o.animation ?? d.animationDefault} className="h-5 w-5 accent-basilico" />
                  <span><strong>Falling {d.particle === "snow" ? "snowflakes" : d.particle === "heart" ? "hearts" : d.particle === "spark" ? "sparkles" : d.particle === "leaf" ? "autumn petals" : "stars"}</strong><br /><span className="text-sm text-forno-soft">Gentle animation across the website</span></span>
                </label>
                <div className="field"><label>Featured package</label><select name={`${d.key}_package`} defaultValue={o.packageSlug ?? ""} className="input"><option value="">None</option>{pk.map((p) => <option key={p.slug} value={p.slug}>{p.name}{p.active ? "" : " (hidden)"}</option>)}</select></div>
              </div>
            </Card>
          );
        })}
        <button className="btn btn-primary">Save seasonal settings</button>
      </form>
    </>
  );
}
