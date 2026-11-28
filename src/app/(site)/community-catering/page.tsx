import type { Metadata } from "next";
import { SectorPage } from "@/components/sector-page";

export const metadata: Metadata = {
  title: "Church & Community Group Pizza Catering in Finchley",
  description: "Pizza catering for churches, community centres, charities and local associations in Finchley and North London.",
  alternates: { canonical: "/community-catering" },
};

export default function Page() {
  return <SectorPage c={{
    eventType: "community",
    title: "Pizza for churches and community groups",
    intro: "Hot pizza for after a service, a youth group, a charity evening or a community gathering. Delivered from our kitchen in Finchley Central.",
    goodFor: ["Church events and youth groups", "Community centre gatherings", "Local association meetings", "Charity and fundraising events", "Volunteer thank-you evenings"],
    sections: [
      { heading: "Simple to organise", body: "Order online, or request a quote if you need to confirm numbers first." },
      { heading: "Feeding a crowd", body: "For larger community events, send us your expected numbers. We'll help you work out quantities and confirm a delivery time." },
    ],
    quoteLead: "Organising food for a community event?",
  }} />;
}
