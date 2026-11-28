import type { Metadata } from "next";
import { SectorPage } from "@/components/sector-page";

export const metadata: Metadata = {
  title: "Birthday Party Pizza Catering in Finchley & North London",
  description: "Birthday party pizza catering in Finchley and North London. Halal pizza delivered to your party, or our mobile pizza oven baking fresh on the day.",
  alternates: { canonical: "/birthday-party-catering" },
};

export default function Page() {
  return <SectorPage c={{
    eventType: "birthday",
    title: "Birthday party pizza",
    intro: "From kids' parties to milestone birthdays. Order pizza delivered to the party, or book our mobile pizza oven to bake fresh in front of your guests.",
    goodFor: ["Children's birthday parties", "Teen and student birthdays", "18th, 21st, 30th, 40th and 50th birthdays", "Garden and weekend parties", "Surprise parties"],
    sections: [
      { heading: "Pick a time that suits the party", body: "Choose your delivery date and time slot at checkout. You'll only see times we can deliver in." },
      { heading: "Plenty for everyone", body: "Mix pizzas with garlic bread, sides, dips, drinks and desserts. The full price is shown before you pay." },
    ],
    quoteLead: "Want the mobile pizza oven at your birthday party?",
  }} />;
}
