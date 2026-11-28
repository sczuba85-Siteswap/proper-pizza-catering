import { adminAction, bool, int, optStr, str } from "@/lib/admin";
import { audit, requirePermission } from "@/lib/auth";
import { bankDetailsComplete, getSettings, onlineOrderingOpen, saveSettings, stripeMode, type Settings } from "@/lib/settings";
import { emailTransportName } from "@/lib/email";
import { parsePounds, penceToPounds } from "@/lib/money";
import { saveUpload } from "@/lib/images";
import { Card, PageHead } from "@/components/admin/ui";

export const metadata = { title: "Settings" };
const BACK = "/admin/settings";

async function saveBusiness(fd: FormData) {
  "use server";
  await adminAction("settings.critical", BACK, async (u) => {
    const st = await getSettings();
    const email = optStr(fd, "email");
    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error("Check the email address.");
    const insta = optStr(fd, "instagramUrl");
    if (insta && !/^https:\/\/(www\.)?instagram\.com\/[\w.]+\/?$/.test(insta)) throw new Error("Instagram link should look like https://www.instagram.com/yourname/");
    const logo = await saveUpload(fd.get("logo"), "Logo", { maxWidth: 512 });
    const hero = await saveUpload(fd.get("hero"), "Pizza from Proper Pizza", { maxWidth: 1800 });
    const gallery: string[] = [];
    for (const f of fd.getAll("gallery")) { const g = await saveUpload(f, null); if (g) gallery.push(g); }
    const removeGallery = new Set(fd.getAll("removeGallery").map(String));
    const patch: Partial<Settings> = {
      businessName: str(fd, "businessName") || st.businessName, divisionName: str(fd, "divisionName") || st.divisionName,
      addressLine: str(fd, "addressLine") || st.addressLine, phone: optStr(fd, "phone"), mobile: optStr(fd, "mobile"), email, instagramUrl: insta,
      aboutText: optStr(fd, "aboutText"),
      logoImageId: bool(fd, "removeLogo") ? null : logo ?? st.logoImageId,
      heroImageId: bool(fd, "removeHero") ? null : hero ?? st.heroImageId,
      galleryImageIds: [...st.galleryImageIds.filter((g) => !removeGallery.has(g)), ...gallery].slice(0, 16),
      halal: { all: bool(fd, "halalAll"), statement: str(fd, "halalStatement") || st.halal.statement, certifier: optStr(fd, "halalCertifier") },
      confirmedServices: { mobileOven: bool(fd, "mobileOven"), onSiteCooking: bool(fd, "onSiteCooking"), staffedCatering: bool(fd, "staffedCatering") },
    };
    await saveSettings(patch);
    await audit(u.id, "settings.business", "settings", null, { fields: Object.keys(patch) });
    return "Business details saved.";
  });
}

async function saveOrdering(fd: FormData) {
  "use server";
  await adminAction("settings.critical", BACK, async (u) => {
    const method = str(fd, "paymentMethod") === "stripe" ? "stripe" : "bank_transfer";
    const sort = str(fd, "sortCode").replace(/\s/g, ""), acct = str(fd, "accountNumber").replace(/\s/g, ""), name = str(fd, "accountName");
    let bankDetails: Settings["bankDetails"] = (await getSettings()).bankDetails;
    if (name || sort || acct) {
      if (!/^\d{2}-?\d{2}-?\d{2}$/.test(sort)) throw new Error("Sort code should be 6 digits, like 12-34-56.");
      if (!/^\d{8}$/.test(acct)) throw new Error("Account number should be 8 digits.");
      if (!name) throw new Error("Enter the account name.");
      bankDetails = { accountName: name.slice(0, 120), sortCode: sort.replace(/^(\d{2})-?(\d{2})-?(\d{2})$/, "$1-$2-$3"), accountNumber: acct, bankName: optStr(fd, "bankName") };
    }
    const emails = str(fd, "adminNotifyEmails").split(/[\s,;]+/).filter(Boolean);
    if (emails.some((e) => !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e))) throw new Error("Check the alert email addresses.");
    const patch: Partial<Settings> = {
      paymentMethod: method, bankDetails, paymentsEnabled: bool(fd, "paymentsEnabled"),
      paymentWindowHours: int(fd, "paymentWindowHours", { min: 1, max: 336 })!, holdMinutes: int(fd, "holdMinutes", { min: 30, max: 240 })!,
      minOrderPence: parsePounds(fd.get("minOrder")), manualConfirmTotalPence: parsePounds(fd.get("manualTotal")),
      manualConfirmGuests: int(fd, "manualGuests", { optional: true, min: 1 }), largeBookingAlertPence: parsePounds(fd.get("largeAlert")),
      adminNotifyEmails: emails, orderingEnabled: bool(fd, "orderingEnabled"),
      bulkDiscount: { enabled: bool(fd, "bulkEnabled"), tiers: [1, 2].map((n) => ({ minPizzas: int(fd, `bulkMin${n}`, { min: 0, max: 500, optional: true }) ?? 0, percent: int(fd, `bulkPercent${n}`, { min: 0, max: 90, optional: true }) ?? 0 })).filter((x) => x.minPizzas > 1 && x.percent > 0) },
    };
    await saveSettings(patch);
    const after = await getSettings();
    // Never log bank details in full
    await audit(u.id, "settings.ordering", "settings", null, { ...patch, bankDetails: bankDetails ? `****${bankDetails.accountNumber.slice(-4)}` : null });
    if (patch.orderingEnabled && !onlineOrderingOpen(after)) return "Saved, but online ordering can't open yet: " + (method === "bank_transfer" ? "add complete bank details." : "Stripe isn't connected.");
    return "Ordering and payment settings saved.";
  });
}

export default async function SettingsPage() {
  await requirePermission("settings.critical");
  const st = await getSettings();
  const b = st.bankDetails;
  const mail = emailTransportName();
  const Img = ({ id, alt }: { id: string; alt: string }) => (
    // eslint-disable-next-line @next/next/no-img-element
    <img src={`/api/images/${id}`} alt={alt} className="h-20 w-20 rounded-sm object-cover" />
  );
  return (
    <>
      <PageHead title="Settings" />
      <div className="mb-6 grid gap-3 md:grid-cols-3">
        <Card><p className="text-sm text-forno-soft">Online ordering</p><p className={`text-lg font-semibold ${onlineOrderingOpen(st) ? "text-basilico" : "text-pomodoro"}`}>{onlineOrderingOpen(st) ? "Open" : "Closed (quotes only)"}</p></Card>
        <Card><p className="text-sm text-forno-soft">Email sending</p><p className={`text-lg font-semibold ${["smtp", "resend"].includes(mail) ? "text-basilico" : "text-pomodoro"}`}>{mail === "smtp" ? "Connected (mailbox)" : mail === "resend" ? "Connected (Resend)" : mail === "log" ? "Test mode: not sending" : "Not connected"}</p><p className="text-xs text-forno-soft">Set on the server. See the setup guide.</p></Card>
        <Card><p className="text-sm text-forno-soft">Card payments (Stripe)</p><p className="text-lg font-semibold">{st.paymentMethod === "stripe" ? stripeMode() : "Off: bank transfer only"}</p></Card>
      </div>

      <form action={saveOrdering} className="space-y-6">
        <Card title="Ordering and payment">
          <label className="mb-4 flex items-start gap-3 rounded-sm bg-farina p-3"><input type="checkbox" name="orderingEnabled" defaultChecked={st.orderingEnabled} className="mt-0.5 h-5 w-5 accent-basilico" /><span><strong>Online ordering is switched on</strong><br /><span className="text-sm">Untick to take quote requests only.</span></span></label>
          <fieldset className="mb-4"><legend className="label">How customers pay</legend>
            <label className="mr-6 inline-flex items-center gap-2"><input type="radio" name="paymentMethod" value="bank_transfer" defaultChecked={st.paymentMethod === "bank_transfer"} className="accent-basilico" /> Bank transfer</label>
            <label className="inline-flex items-center gap-2"><input type="radio" name="paymentMethod" value="stripe" defaultChecked={st.paymentMethod === "stripe"} className="accent-basilico" /> Card (Stripe)</label>
          </fieldset>
          <div className="grid gap-3 md:grid-cols-2">
            <div className="field"><label htmlFor="accountName">Account name</label><input id="accountName" name="accountName" defaultValue={b?.accountName ?? ""} className="input" autoComplete="off" /></div>
            <div className="field"><label htmlFor="bankName">Bank (optional)</label><input id="bankName" name="bankName" defaultValue={b?.bankName ?? ""} className="input" autoComplete="off" /></div>
            <div className="field"><label htmlFor="sortCode">Sort code</label><input id="sortCode" name="sortCode" defaultValue={b?.sortCode ?? ""} placeholder="12-34-56" inputMode="numeric" className="input" autoComplete="off" /></div>
            <div className="field"><label htmlFor="accountNumber">Account number</label><input id="accountNumber" name="accountNumber" defaultValue={b?.accountNumber ?? ""} placeholder="8 digits" inputMode="numeric" className="input" autoComplete="off" /></div>
            <div className="field"><label htmlFor="pwh">Time to pay by bank transfer (hours)</label><input id="pwh" name="paymentWindowHours" type="number" defaultValue={st.paymentWindowHours} className="input" /><p className="hint">The delivery slot is held this long, or until the delivery time if sooner.</p></div>
            <div className="field"><label htmlFor="hm">Card checkout hold (minutes)</label><input id="hm" name="holdMinutes" type="number" defaultValue={st.holdMinutes} className="input" /></div>
          </div>
          {st.paymentMethod === "bank_transfer" && !bankDetailsComplete(st) && <p className="mt-3 text-sm font-semibold text-pomodoro">Add the bank details before switching ordering on.</p>}
          <label className="mt-3 flex items-center gap-2 text-sm"><input type="checkbox" name="paymentsEnabled" defaultChecked={st.paymentsEnabled} className="accent-basilico" /> Allow card payments when Stripe is the payment method</label>
        </Card>
        <Card title="Order rules">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="field"><label htmlFor="minOrder">Minimum order £ (optional)</label><input id="minOrder" name="minOrder" defaultValue={penceToPounds(st.minOrderPence)} className="input" /></div>
            <div className="field md:col-span-2 rounded-sm bg-farina/60 p-3">
              <label className="flex items-center gap-2"><input type="checkbox" name="bulkEnabled" defaultChecked={st.bulkDiscount.enabled} className="h-5 w-5 accent-basilico" /> Bulk pizza discount</label>
              {[0, 1].map((i) => (
                <div key={i} className="mt-2 flex flex-wrap items-center gap-2 text-sm">Orders of <input name={`bulkMin${i + 1}`} type="number" defaultValue={st.bulkDiscount.tiers[i]?.minPizzas ?? ""} className="input !w-20" aria-label={`Tier ${i + 1} minimum pizzas`} /> or more pizzas get <input name={`bulkPercent${i + 1}`} type="number" defaultValue={st.bulkDiscount.tiers[i]?.percent ?? ""} className="input !w-20" aria-label={`Tier ${i + 1} percent off`} /> % off the pizzas.</div>
              ))}
            </div>
            <div className="field"><label htmlFor="largeAlert">Email me about bookings over £ (optional)</label><input id="largeAlert" name="largeAlert" defaultValue={penceToPounds(st.largeBookingAlertPence)} className="input" /></div>
            <div className="field"><label htmlFor="manualTotal">Orders over £ need my approval first (optional)</label><input id="manualTotal" name="manualTotal" defaultValue={penceToPounds(st.manualConfirmTotalPence)} className="input" /></div>
            <div className="field"><label htmlFor="manualGuests">…or for this many people or more (optional)</label><input id="manualGuests" name="manualGuests" type="number" defaultValue={st.manualConfirmGuests ?? ""} className="input" /></div>
            <div className="field md:col-span-2"><label htmlFor="ane">Send order alerts to</label><input id="ane" name="adminNotifyEmails" defaultValue={st.adminNotifyEmails.join(", ")} className="input" /><p className="hint">Separate several addresses with commas.</p></div>
          </div>
        </Card>
        <button className="btn btn-primary">Save ordering and payment</button>
      </form>

      <form action={saveBusiness} className="mt-10 space-y-6">
        <Card title="Business details">
          <div className="grid gap-3 md:grid-cols-2">
            <div className="field"><label htmlFor="bn">Business name</label><input id="bn" name="businessName" defaultValue={st.businessName} className="input" /></div>
            <div className="field"><label htmlFor="dn">Catering name</label><input id="dn" name="divisionName" defaultValue={st.divisionName} className="input" /></div>
            <div className="field md:col-span-2"><label htmlFor="ad">Address</label><input id="ad" name="addressLine" defaultValue={st.addressLine} className="input" /></div>
            <div className="field"><label htmlFor="ph">Shop phone</label><input id="ph" name="phone" defaultValue={st.phone ?? ""} className="input" /></div>
            <div className="field"><label htmlFor="mo">Mobile / WhatsApp</label><input id="mo" name="mobile" defaultValue={st.mobile ?? ""} className="input" /></div>
            <div className="field"><label htmlFor="em">Email shown to customers</label><input id="em" name="email" defaultValue={st.email ?? ""} className="input" /></div>
            <div className="field"><label htmlFor="ig">Instagram link</label><input id="ig" name="instagramUrl" defaultValue={st.instagramUrl ?? ""} className="input" /></div>
          </div>
        </Card>
        <Card title="Halal and services">
          <label className="flex items-center gap-2"><input type="checkbox" name="halalAll" defaultChecked={st.halal.all} className="h-5 w-5 accent-basilico" /> Show the halal statement on the website</label>
          <div className="mt-3 grid gap-3 md:grid-cols-2">
            <div className="field"><label htmlFor="hs">Halal statement</label><input id="hs" name="halalStatement" defaultValue={st.halal.statement} className="input" /></div>
            <div className="field"><label htmlFor="hc">Certified by (only if you hold a certificate)</label><input id="hc" name="halalCertifier" defaultValue={st.halal.certifier ?? ""} placeholder="e.g. the certifying body's name" className="input" /></div>
          </div>
          <p className="mt-4 label">Services you offer</p>
          <label className="flex items-center gap-2 py-1"><input type="checkbox" name="mobileOven" defaultChecked={st.confirmedServices.mobileOven} className="h-5 w-5 accent-basilico" /> Mobile pizza oven at events</label>
          <label className="flex items-center gap-2 py-1"><input type="checkbox" name="onSiteCooking" defaultChecked={st.confirmedServices.onSiteCooking} className="h-5 w-5 accent-basilico" /> Cooking on site</label>
          <label className="flex items-center gap-2 py-1"><input type="checkbox" name="staffedCatering" defaultChecked={st.confirmedServices.staffedCatering} className="h-5 w-5 accent-basilico" /> Staff to serve at events</label>
        </Card>
        <Card title="Logo and photos">
          <div className="grid gap-6 md:grid-cols-3">
            <div><p className="label">Logo</p>{st.logoImageId ? <Img id={st.logoImageId} alt="Logo" /> : <p className="text-sm text-forno-soft">Using the built-in Proper Pizza logo.</p>}<input type="file" name="logo" accept="image/*" className="mt-2 text-sm" aria-label="Upload logo" />{st.logoImageId && <label className="mt-1 flex gap-2 text-sm"><input type="checkbox" name="removeLogo" /> Remove</label>}</div>
            <div><p className="label">Home page main photo</p>{st.heroImageId && <Img id={st.heroImageId} alt="Main photo" />}<input type="file" name="hero" accept="image/*" className="mt-2 text-sm" aria-label="Upload main photo" />{st.heroImageId && <label className="mt-1 flex gap-2 text-sm"><input type="checkbox" name="removeHero" /> Remove</label>}</div>
            <div><p className="label">Gallery photos</p><div className="flex flex-wrap gap-2">{st.galleryImageIds.map((g) => <label key={g} className="text-xs"><Img id={g} alt="" /><input type="checkbox" name="removeGallery" value={g} /> Remove</label>)}</div><input type="file" name="gallery" accept="image/*" multiple className="mt-2 text-sm" aria-label="Upload gallery photos" /></div>
          </div>
          <p className="hint mt-3">Only use your own photos, or ones you have permission to use.</p>
        </Card>
        <button className="btn btn-primary">Save business details</button>
      </form>
    </>
  );
}
