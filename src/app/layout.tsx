import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL ?? "http://localhost:3000"),
  title: { default: "Pizza Catering in Finchley & North London | Proper Pizza Catering", template: "%s | Proper Pizza Catering" },
  description: "Pizza catering from Proper Pizza in Finchley Central — order online for offices, schools, community groups, parties and events across North London.",
  openGraph: { siteName: "Proper Pizza Catering", locale: "en_GB", type: "website" },
};

export const viewport: Viewport = { themeColor: "#1d4a33", width: "device-width", initialScale: 1 };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-GB">
      <body className="min-h-screen antialiased">{children}</body>
    </html>
  );
}
