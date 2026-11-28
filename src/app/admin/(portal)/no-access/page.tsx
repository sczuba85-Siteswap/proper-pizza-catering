import Link from "next/link";
import { requireUser } from "@/lib/auth";
import { PERMISSIONS, type Permission } from "@/lib/permissions";

export const metadata = { title: "No access" };

export default async function NoAccess({ searchParams }: { searchParams: Promise<{ p?: string }> }) {
  await requireUser();
  const p = (await searchParams).p as Permission | undefined;
  return (
    <div className="max-w-xl rounded-sm bg-white p-8 shadow-sm">
      <h1 className="font-display text-3xl">Your account can&apos;t do that</h1>
      <p className="mt-3 text-forno-soft">{p && PERMISSIONS[p] ? <>This needs the &ldquo;{PERMISSIONS[p]}&rdquo; permission. </> : null}Nothing was changed. Ask the owner if you need access.</p>
      <Link href="/admin" className="btn btn-green mt-6">Back to dashboard</Link>
    </div>
  );
}
