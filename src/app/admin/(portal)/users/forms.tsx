"use client";
import { useActionState } from "react";
import { createUser, resetPassword, type TempPwState } from "./actions";

function Reveal({ s }: { s: TempPwState }) {
  if (s.error) return <p role="alert" className="mt-2 text-sm font-medium text-pomodoro">{s.error}</p>;
  if (!s.password) return null;
  return (
    <div role="status" className="mt-3 rounded-sm border-2 border-basilico bg-basilico-soft p-3 text-sm">
      <p>Temporary password for <strong>{s.email}</strong>. It&apos;s shown <strong>once</strong>:</p>
      <p className="my-2 select-all font-mono text-lg">{s.password}</p>
      <p>Give it to them in person or by phone, not by email. They&apos;ll choose their own password when they first sign in.</p>
    </div>
  );
}

export function CreateUserForm() {
  const [state, action, pending] = useActionState(createUser, {});
  return (
    <form action={action}>
      <div className="grid gap-2 sm:grid-cols-[1fr_1fr_160px_auto]">
        <input name="name" placeholder="Full name" className="input" required aria-label="Full name" />
        <input name="email" type="email" placeholder="Email" className="input" required aria-label="Email" />
        <select name="role" className="input" aria-label="Role"><option value="OPERATOR">Operator</option><option value="OWNER">Owner (full access)</option></select>
        <button className="btn btn-green" disabled={pending}>Create account</button>
      </div>
      <Reveal s={state} />
    </form>
  );
}

export function ResetPasswordForm({ id }: { id: string }) {
  const [state, action, pending] = useActionState(resetPassword, {});
  return (
    <form action={action}>
      <input type="hidden" name="id" value={id} />
      <button className="text-sm underline" disabled={pending}>Reset password</button>
      <Reveal s={state} />
    </form>
  );
}
