import { asc } from "drizzle-orm";
import { db, s } from "@/db";
import { requirePermission } from "@/lib/auth";
import { GRANTABLE_TO_OPERATOR, PERMISSIONS, permissionsFor } from "@/lib/permissions";
import { formatLondon } from "@/lib/time";
import { Card, PageHead } from "@/components/admin/ui";
import { updateUser } from "./actions";
import { CreateUserForm, ResetPasswordForm } from "./forms";

export const metadata = { title: "Admin accounts" };

export default async function Users() {
  const me = await requirePermission("users.manage");
  const users = await db.select().from(s.users).orderBy(asc(s.users.role), asc(s.users.name));
  return (
    <>
      <PageHead title="Admin accounts" />
      <div className="space-y-5">
        {users.map((u) => {
          const perms = permissionsFor(u.role, u.extraPermissions);
          return (
            <Card key={u.id}>
              <form action={updateUser} className="space-y-3">
                <input type="hidden" name="id" value={u.id} />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <input name="name" defaultValue={u.name} className="input !min-h-9 !py-1 font-semibold" aria-label="Name" />
                    <p className="mt-1 text-sm text-forno-soft">{u.email} · {u.role === "OWNER" ? "Owner" : "Operator"} · last sign-in {u.lastLoginAt ? formatLondon(u.lastLoginAt) : "never"}{u.mustChangePassword ? " · hasn't set a password yet" : ""}</p>
                  </div>
                  <label className="flex items-center gap-2"><input type="checkbox" name="active" defaultChecked={u.active} disabled={u.id === me.id} className="h-5 w-5 accent-basilico" /> Account active</label>
                  {u.id === me.id && <input type="hidden" name="active" value="on" />}
                </div>
                {u.role === "OPERATOR" ? (
                  <div>
                    <p className="text-sm">Can always: {[...perms].filter((p) => !GRANTABLE_TO_OPERATOR.includes(p)).map((p) => PERMISSIONS[p].toLowerCase()).join("; ")}.</p>
                    <p className="label mt-3">Extra access you can give</p>
                    <div className="grid gap-1 sm:grid-cols-2">
                      {GRANTABLE_TO_OPERATOR.map((p) => <label key={p} className="flex items-center gap-2 text-sm"><input type="checkbox" name={`perm_${p}`} defaultChecked={perms.has(p)} className="h-4 w-4 accent-basilico" />{PERMISSIONS[p]}</label>)}
                    </div>
                    <p className="mt-2 text-xs text-forno-soft">Operators can never manage admin accounts, Stripe or critical settings.</p>
                  </div>
                ) : <p className="text-sm">Full access to everything.</p>}
                <button className="btn btn-green">Save</button>
              </form>
              <div className="mt-3 border-t border-forno/10 pt-3"><ResetPasswordForm id={u.id} /></div>
            </Card>
          );
        })}
        <Card title="Add an account"><CreateUserForm /></Card>
      </div>
    </>
  );
}
