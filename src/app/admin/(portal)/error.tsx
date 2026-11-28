"use client";
import Link from "next/link";

export default function AdminError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  const forbidden = false; void error;
  return (
    <div className="max-w-xl rounded-sm bg-white p-8 shadow-sm">
      <h1 className="font-display text-3xl">{forbidden ? "This page isn't available on your account" : "Something went wrong"}</h1>
      <p className="mt-3 text-forno-soft">{forbidden ? "Ask the owner if you need access." : "Try again. If it keeps happening, tell the owner what you were doing."}</p>
      <div className="mt-6 flex gap-3">
        <Link href="/admin" className="btn btn-green">Back to dashboard</Link>
        {!forbidden && <button onClick={reset} className="btn btn-ghost">Try again</button>}
      </div>
    </div>
  );
}
