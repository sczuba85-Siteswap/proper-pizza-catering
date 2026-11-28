import type { Metadata } from "next";
export const metadata: Metadata = { title: { default: "Admin", template: "%s | Proper Pizza Catering Admin" }, robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";
export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <div className="min-h-screen bg-[#f4f1ea] text-forno">{children}</div>;
}
