import type { Metadata } from "next";
import { SectorPage } from "@/components/sector-page";

export const metadata: Metadata = {
  title: "Wedding & Special Event Pizza Catering in London",
  description: "Wedding pizza catering and special event catering in North London from Proper Pizza, Finchley Central. Request a tailored quote for receptions, evening food and occasions.",
  alternates: { canonical: "/wedding-catering" },
};

export default function Page() {
  return <SectorPage c={{
    eventType: "wedding",
    premium: true,
    title: "Pizza for weddings and special occasions",
    intro: "Evening food for a wedding reception, a milestone birthday or a special occasion. Every special event is quoted individually, so tell us about your day.",
    goodFor: ["Wedding receptions and evening food", "Engagement parties", "Milestone birthdays and anniversaries", "Private celebrations at your venue"],
    sections: [
      { heading: "A tailored quote", body: "Share your date, venue, guest numbers, timings and any dietary needs. We'll reply with a quote for you to review. Nothing is booked or paid until you're happy." },
    ],
    quoteLead: "Tell us about your wedding or special event.",
  }} />;
}
