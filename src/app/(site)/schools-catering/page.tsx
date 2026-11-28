import type { Metadata } from "next";
import { SectorPage } from "@/components/sector-page";

export const metadata: Metadata = {
  title: "School & University Pizza Catering in North London",
  description: "Pizza catering for schools, colleges and universities in North London from Proper Pizza, Finchley Central. Staff events, celebrations and student events.",
  alternates: { canonical: "/schools-catering" },
};

export default function Page() {
  return <SectorPage c={{
    eventType: "education",
    title: "Pizza catering for schools, colleges and universities",
    intro: "Feed a staff room, a sports day or a student social. Order online for smaller events, or send an enquiry for larger bookings and special requirements.",
    goodFor: ["Staff meetings and INSET days", "End-of-term and school celebrations", "Student union and society events", "Open days and parents' evenings", "Sports and club events"],
    sections: [
      { heading: "Larger bookings and special requirements", body: "Catering for a whole year group, or need food for several dietary needs? Request a quote with your numbers and requirements. We'll reply with options before anything is booked." },
      { heading: "Allergies and dietary needs", body: "Tell us about every allergy and dietary need when you order or enquire. Our allergen information is on the menu page, and we'll answer any questions before your event." },
    ],
    quoteLead: "Catering for a large school or university event?",
  }} />;
}
