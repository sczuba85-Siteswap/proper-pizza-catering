import type { Metadata } from "next";
import { SectorPage } from "@/components/sector-page";

export const metadata: Metadata = {
  title: "Corporate & Office Pizza Catering in London",
  description: "Corporate pizza catering and office pizza delivery in London from Proper Pizza, Finchley Central. Order online for staff lunches, meetings, training days and conferences.",
  alternates: { canonical: "/corporate-catering" },
};

export default function Page() {
  return <SectorPage c={{
    eventType: "corporate",
    title: "Office and corporate pizza catering",
    intro: "Lunch for a meeting, a training day or the whole office. Order online and choose a delivery slot. You see an itemised price breakdown before you pay.",
    goodFor: ["Staff lunches and team meetings", "Training days and workshops", "Conferences and business events", "Client meetings", "Office celebrations"],
    sections: [
      { heading: "Book ahead, on schedule", body: "Choose the date and delivery window you need when you order. Booking ahead secures your delivery slot." },
      { heading: "Regular office orders", body: "Need pizza every week or every month? Request a quote and tell us how often. We'll agree a regular schedule with you." },
      { heading: "Larger bookings", body: "For big headcounts or several drop-offs, send us the details. We'll check capacity and confirm before you pay anything." },
    ],
    quoteLead: "Planning lunch for a large team or a recurring order?",
  }} />;
}
