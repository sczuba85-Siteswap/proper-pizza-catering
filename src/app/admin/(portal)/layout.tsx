import Link from "next/link";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { logout, requireUser, setTrainingMode, audit } from "@/lib/auth";
import type { Permission } from "@/lib/permissions";
import { Flash } from "@/components/admin/flash";

const NAV: { href: string; label: string; perm: Permission }[] = [
  { href: "/admin", label: "Dashboard", perm: "orders.view" },
  { href: "/admin/orders", label: "Orders", perm: "orders.view" },
  { href: "/admin/deliveries", label: "Deliveries", perm: "deliveries.manage" },
  { href: "/admin/enquiries", label: "Quote enquiries", perm: "enquiries.manage" },
  { href: "/admin/customers", label: "Customers", perm: "customers.view" },
  { href: "/admin/menu", label: "Menu", perm: "menu.manage" },
  { href: "/admin/packages", label: "Packages", perm: "packages.manage" },
  { href: "/admin/schedule", label: "Delivery slots", perm: "schedule.manage" },
  { href: "/admin/reports", label: "Reports", perm: "reports.operational" },
  { href: "/admin/seasons", label: "Seasonal modes", perm: "menu.manage" },
  { href: "/admin/settings", label: "Settings", perm: "settings.critical" },
  { href: "/admin/users", label: "Admin accounts", perm: "users.manage" },
  { href: "/admin/audit", label: "Audit log", perm: "audit.view" },
  { href: "/admin/training", label: "Training", perm: "training.view" },
];

async function signOut() { "use server"; await logout(); redirect("/admin/login"); }
async function toggleTraining(fd: FormData) {
  "use server";
  const u = await requireUser();
  const on = fd.get("on") === "1";
  await setTrainingMode(u.sessionId, on);
  await audit(u.id, on ? "training.on" : "training.off", null, null, null, true);
  redirect(on ? "/admin/training?ok=Training%20mode%20is%20on" : "/admin?ok=Training%20mode%20is%20off");
}

export default async function PortalLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser();
  const items = NAV.filter((n) => user.permissions.has(n.perm));
  return (
    <div className="lg:grid lg:min-h-screen lg:grid-cols-[232px_1fr]">
      <aside className="bg-basilico text-avorio no-print">
        <div className="flex items-center gap-3 px-5 py-4">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/brand/proper-pizza-logo.webp" alt="" width={36} height={36} />
          <span className="font-display text-xl">Catering admin</span>
        </div>
        <details className="lg:hidden" >
          <summary className="cursor-pointer px-5 pb-3 text-sm underline">Menu</summary>
          <Nav items={items} />
        </details>
        <div className="hidden lg:block"><Nav items={items} /></div>
        <div className="border-t border-avorio/15 px-5 py-4 text-sm">
          <p className="font-semibold">{user.name}</p>
          <p className="text-avorio/70">{user.role === "OWNER" ? "Owner" : "Operator"}</p>
          <div className="mt-3 flex gap-3">
            <Link href="/admin/account" className="underline">Password</Link>
            <form action={signOut}><button className="underline">Sign out</button></form>
          </div>
        </div>
      </aside>
      <div className="min-w-0">
        {user.trainingMode ? (
          <div className="no-print flex flex-wrap items-center justify-between gap-3 bg-crosta px-5 py-2.5 text-sm font-semibold text-forno">
            <span>TRAINING MODE: you&apos;re working with sample orders. Nothing is charged, emailed or delivered.</span>
            <form action={toggleTraining}><input type="hidden" name="on" value="0" /><button className="rounded-sm bg-forno px-3 py-1 text-avorio">Exit training mode</button></form>
          </div>
        ) : user.permissions.has("training.view") ? (
          <div className="no-print flex justify-end px-5 pt-3 text-sm">
            <form action={toggleTraining}><input type="hidden" name="on" value="1" /><button className="underline text-forno-soft">Switch to training mode</button></form>
          </div>
        ) : null}
        <main className="px-4 py-6 sm:px-8">
          <Suspense><Flash /></Suspense>
          {children}
        </main>
      </div>
    </div>
  );
}

function Nav({ items }: { items: typeof NAV }) {
  return (
    <nav aria-label="Admin">
      <ul className="px-3 pb-4">
        {items.map((n) => <li key={n.href}><Link href={n.href} className="block rounded-sm px-3 py-2 hover:bg-avorio/10">{n.label}</Link></li>)}
      </ul>
    </nav>
  );
}
