import type { Metadata } from "next";
import { SectorPage } from "@/components/sector-page";

export const metadata: Metadata = {
  title: "Party Pizza Catering in Finchley & North London",
  description: "Party pizza catering for birthdays, family gatherings, anniversaries and private parties in Finchley and North London. Order online from Proper Pizza.",
  alternates: { canonical: "/party-catering" },
};

export default function Page() {
  return <SectorPage c={{
    eventType: "party",
    title: "Pizza catering for parties and celebrations",
    intro: "Birthdays, family gatherings and get-togethers. Choose your pizzas and sides, pick a delivery time and leave the cooking to us.",
    goodFor: ["Birthday parties", "Family gatherings", "Private parties", "Anniversaries", "Engagement celebrations"],
    sections: [
      { heading: "Choose your delivery time", body: "Pick the date and time slot that suits your party when you check out. You'll only see times we can deliver in." },
      { heading: "Mix and match", body: "Add pizzas, garlic bread, sides, dips, drinks and desserts. You'll see the full price before you pay." },
    ],
    quoteLead: "Planning a bigger celebration?",
  }} />;
}
