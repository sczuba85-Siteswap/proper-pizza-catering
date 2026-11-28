export type Module = { key: string; title: string; steps: string[]; tip?: string };

// Written for the business operator. Plain language, one action per step.
export const MODULES: Module[] = [
  { key: "login", title: "Logging in", steps: [
    "Go to properpizzacatering.co.uk/admin on your phone or computer.",
    "Enter your own email and password. Never use someone else's login, and never share yours.",
    "The first time, you'll be asked to set your own password (at least 12 letters and numbers).",
    "When you've finished, tap Sign out, especially on a shared computer.",
  ], tip: "Forgotten your password? Ask the owner to reset it. They'll give you a new temporary one." },
  { key: "dashboard", title: "Understanding the dashboard", steps: [
    "The dashboard shows today's deliveries, orders that need confirming, and orders awaiting payment.",
    "A box with a red outline needs action now.",
    "Tap any number to see the orders behind it.",
    "Needs action lists large orders to approve and paid orders to accept.",
  ] },
  { key: "new-order", title: "Receiving a new order", steps: [
    "When a customer orders, the shop email gets an alert, and the order appears under Orders.",
    "Open the order. Check the date, time slot, address and items.",
    "Read the red allergy box carefully if there is one.",
    "If something is unclear, call the customer using the number on the order.",
  ] },
  { key: "payment", title: "Checking payment status", steps: [
    "Every order shows a payment label: Unpaid, Paid, Refunded and so on.",
    "Customers pay by bank transfer using the order reference (PPC-…).",
    "Check the business bank account for a payment with that reference and amount.",
    "When it has arrived, open the order, check the amount and tap Mark as paid. The customer gets a confirmation email.",
    "Only mark an order as paid when the money is actually in the account.",
  ], tip: "Never take bank details or payments over the phone or by email for someone else." },
  { key: "confirm", title: "Confirming a booking", steps: [
    "Paid orders show Payment confirmed. Open the order and choose Accepted under Update progress.",
    "Large orders show Awaiting confirmation. Check the kitchen and drivers can handle it.",
    "Tap Approve order to send the customer the payment details, or Decline order with a polite reason.",
  ] },
  { key: "docket", title: "Printing a kitchen docket", steps: [
    "Open the order and tap Print kitchen docket.",
    "A simple ticket opens: reference, time, allergies first, then the items in big type.",
    "Tap Print. It fits a normal printer or a receipt printer.",
  ] },
  { key: "prepare", title: "Preparing an order", steps: [
    "When the kitchen starts, open the order and choose Preparing, then save.",
    "Use Internal notes to tell the team anything important. Customers never see these notes.",
    "When the food is packed and ready, choose Ready for dispatch.",
  ] },
  { key: "delivery", title: "Assigning a delivery", steps: [
    "Go to Deliveries. It shows every delivery for the day, in time order.",
    "Add your drivers once at the bottom of that page.",
    "For each order, choose the driver and tap Save.",
    "Use Previous day and Next day to plan ahead.",
  ] },
  { key: "progress", title: "Updating order progress", steps: [
    "When the driver leaves, choose Out for delivery. The customer gets an email.",
    "Customers can follow progress on their order link at any time.",
    "If you change something by mistake, you can step back (for example, from Out for delivery to Ready).",
  ] },
  { key: "complete", title: "Completing an order", steps: [
    "When the driver confirms delivery, open the order and choose Completed.",
    "The customer gets a thank-you email and the order moves into the reports.",
  ] },
  { key: "cancel", title: "Handling cancellations", steps: [
    "If a customer cancels, open the order and choose Cancel order. Add the reason in the note box.",
    "The customer is emailed automatically.",
    "If they already paid, don't promise a refund amount. Tell them the owner will confirm it.",
  ] },
  { key: "escalate", title: "Escalating refunds and unusual requests", steps: [
    "Refunds are authorised by the owner only. Add an internal note explaining what happened.",
    "Then call or WhatsApp the owner with the order reference.",
    "Also escalate: very large or unusual orders, complaints, allergy questions you can't answer, and any request to change bank details.",
  ], tip: "If an email asks you to change our bank details or pay someone, it's almost certainly a scam. Tell the owner." },
];
