import Link from "next/link";
export default function NotFound() {
  return (
    <div className="mx-auto max-w-2xl px-4 py-24 text-center">
      <h1 className="font-display text-5xl">Page not found</h1>
      <p className="mt-4 text-lg text-forno-soft">That page doesn&apos;t exist. Try the menu, or send us a quote request.</p>
      <div className="mt-8 flex justify-center gap-3"><Link href="/menu" className="btn btn-green">See the menu</Link><Link href="/quote" className="btn btn-primary">Request a quote</Link></div>
    </div>
  );
}
