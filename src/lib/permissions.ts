import type { Role } from "@/db/schema";

export const PERMISSIONS = {
  "orders.view": "View catering orders",
  "orders.manage": "Confirm, update status and add notes to orders",
  "orders.export": "Download order details",
  "customers.view": "View customer details and order history",
  "enquiries.manage": "View and update quote enquiries",
  "deliveries.manage": "Manage delivery schedule and assign drivers",
  "schedule.manage": "Manage delivery time slots, capacity and closed dates",
  "reports.operational": "View operational reports (volumes, popular products)",
  "reports.financial": "View sales and payment reports",
  "menu.manage": "Add and edit products, categories and photos",
  "pricing.manage": "Change product prices, delivery fees and discounts",
  "packages.manage": "Manage catering packages",
  "payments.record": "Mark bank transfers as received",
  "payments.refund": "Authorise refunds",
  "settings.critical": "Business details, ordering rules, Stripe and email status",
  "users.manage": "Manage administrator accounts and permissions",
  "audit.view": "View the audit log",
  "training.view": "Use the training area",
  "training.reset": "Reset training demo data",
} as const;

export type Permission = keyof typeof PERMISSIONS;

const OPERATOR_DEFAULT: Permission[] = [
  "orders.view", "orders.manage", "orders.export", "customers.view", "enquiries.manage",
  "deliveries.manage", "schedule.manage", "reports.operational", "training.view", "payments.record",
];

/** Permissions the owner may grant to an operator later. Admin management is never grantable. */
export const GRANTABLE_TO_OPERATOR: Permission[] = [
  "menu.manage", "packages.manage", "pricing.manage", "reports.financial", "payments.refund", "training.reset",
];

export function permissionsFor(role: Role, extra: string[] | null | undefined): Set<Permission> {
  if (role === "OWNER") return new Set(Object.keys(PERMISSIONS) as Permission[]);
  const granted = (extra ?? []).filter((p): p is Permission => (GRANTABLE_TO_OPERATOR as string[]).includes(p));
  return new Set([...OPERATOR_DEFAULT, ...granted]);
}

export function can(role: Role, extra: string[] | null | undefined, p: Permission) {
  return permissionsFor(role, extra).has(p);
}
