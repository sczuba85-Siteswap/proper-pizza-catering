// Proper Pizza Catering — database schema (MySQL / MariaDB via Drizzle ORM)
// All money values are integer pence (GBP). All timestamps are stored in UTC.
import {
  mysqlTable, varchar, text, int, boolean, datetime, date, json, mysqlEnum,
  uniqueIndex, index, customType,
} from "drizzle-orm/mysql-core";
import { relations, sql } from "drizzle-orm";
import { randomUUID } from "crypto";

const id = () => varchar("id", { length: 36 }).primaryKey().$defaultFn(() => randomUUID());
const ref = (name: string) => varchar(name, { length: 36 });
const now = (name: string) => datetime(name, { mode: "date" }).notNull().default(sql`CURRENT_TIMESTAMP`);
const longblob = customType<{ data: Buffer }>({ dataType: () => "longblob" });

export const ROLES = ["OWNER", "OPERATOR"] as const;
export type Role = (typeof ROLES)[number];

export const ORDER_STATUSES = [
  "RECEIVED", "AWAITING_CONFIRMATION", "PAYMENT_CONFIRMED", "ACCEPTED", "PREPARING",
  "READY_FOR_DISPATCH", "OUT_FOR_DELIVERY", "COMPLETED", "CANCELLED", "REJECTED",
] as const;
export type OrderStatus = (typeof ORDER_STATUSES)[number];

export const PAYMENT_STATUSES = ["UNPAID", "PENDING", "PAID", "FAILED", "REFUNDED", "PARTIALLY_REFUNDED"] as const;
export type PaymentStatus = (typeof PAYMENT_STATUSES)[number];

export const DELIVERY_STATUSES = ["UNASSIGNED", "SCHEDULED", "OUT_FOR_DELIVERY", "DELIVERED", "FAILED"] as const;
export const ENQUIRY_STATUSES = ["NEW", "CONTACTED", "QUOTED", "CONVERTED", "CLOSED"] as const;
export const PACKAGE_PRICING = ["FIXED", "PER_HEAD", "QUOTE"] as const;

// ───────────── Admin users & security ─────────────
export const users = mysqlTable("users", {
  id: id(),
  email: varchar("email", { length: 191 }).notNull().unique(),
  name: varchar("name", { length: 120 }).notNull(),
  passwordHash: varchar("password_hash", { length: 100 }).notNull(),
  role: mysqlEnum("role", ROLES).notNull(),
  active: boolean("active").notNull().default(true),
  extraPermissions: json("extra_permissions").$type<string[]>(),
  mustChangePassword: boolean("must_change_password").notNull().default(true),
  failedLogins: int("failed_logins").notNull().default(0),
  lockedUntil: datetime("locked_until", { mode: "date" }),
  lastLoginAt: datetime("last_login_at", { mode: "date" }),
  createdAt: now("created_at"),
});

export const sessions = mysqlTable("sessions", {
  id: id(),
  tokenHash: varchar("token_hash", { length: 64 }).notNull().unique(),
  userId: ref("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  expiresAt: datetime("expires_at", { mode: "date" }).notNull(),
  trainingMode: boolean("training_mode").notNull().default(false),
  ip: varchar("ip", { length: 64 }),
  userAgent: varchar("user_agent", { length: 400 }),
  createdAt: now("created_at"),
}, (t) => [index("sessions_user_idx").on(t.userId)]);

export const auditLogs = mysqlTable("audit_logs", {
  id: id(),
  userId: ref("user_id").references(() => users.id, { onDelete: "set null" }),
  action: varchar("action", { length: 80 }).notNull(),
  entity: varchar("entity", { length: 60 }),
  entityId: varchar("entity_id", { length: 60 }),
  details: json("details"),
  ip: varchar("ip", { length: 64 }),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: now("created_at"),
}, (t) => [index("audit_created_idx").on(t.createdAt)]);

export const rateLimits = mysqlTable("rate_limits", {
  key: varchar("key", { length: 191 }).primaryKey(),
  count: int("count").notNull(),
  windowEnd: datetime("window_end", { mode: "date" }).notNull(),
});

// ───────────── Settings & images ─────────────
export const settings = mysqlTable("settings", {
  key: varchar("key", { length: 80 }).primaryKey(),
  value: json("value").notNull(),
  updatedAt: now("updated_at"),
});

export const images = mysqlTable("images", {
  id: id(),
  mime: varchar("mime", { length: 40 }).notNull(),
  data: longblob("data").notNull(),
  width: int("width"),
  height: int("height"),
  alt: varchar("alt", { length: 255 }),
  createdAt: now("created_at"),
});

// ───────────── Menu ─────────────
export const categories = mysqlTable("categories", {
  id: id(),
  name: varchar("name", { length: 120 }).notNull(),
  slug: varchar("slug", { length: 140 }).notNull().unique(),
  description: text("description"),
  parentId: ref("parent_id"),
  sortOrder: int("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const products = mysqlTable("products", {
  id: id(),
  name: varchar("name", { length: 160 }).notNull(),
  slug: varchar("slug", { length: 180 }).notNull().unique(),
  description: text("description"),
  categoryId: ref("category_id").notNull().references(() => categories.id),
  imageId: ref("image_id").references(() => images.id, { onDelete: "set null" }),
  published: boolean("published").notNull().default(false),
  available: boolean("available").notNull().default(true),
  featured: boolean("featured").notNull().default(false),
  minQuantity: int("min_quantity").notNull().default(1),
  dietaryLabels: json("dietary_labels").$type<string[]>(),
  dietaryVerified: boolean("dietary_verified").notNull().default(false),
  allergenInfo: text("allergen_info"),
  allergensApproved: boolean("allergens_approved").notNull().default(false),
  sourceNote: text("source_note"),
  sortOrder: int("sort_order").notNull().default(0),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
}, (t) => [index("products_cat_idx").on(t.categoryId)]);

export const productOptions = mysqlTable("product_options", {
  id: id(),
  productId: ref("product_id").notNull().references(() => products.id, { onDelete: "cascade" }),
  name: varchar("name", { length: 120 }).notNull(),
  pricePence: int("price_pence"), // null = price not set → not orderable
  servesNote: varchar("serves_note", { length: 120 }),
  sortOrder: int("sort_order").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const packages = mysqlTable("packages", {
  id: id(),
  name: varchar("name", { length: 160 }).notNull(),
  slug: varchar("slug", { length: 180 }).notNull().unique(),
  summary: text("summary"),
  servingAssumption: text("serving_assumption"),
  pricing: mysqlEnum("pricing", PACKAGE_PRICING).notNull().default("QUOTE"),
  pricePence: int("price_pence"),
  minGuests: int("min_guests"),
  maxGuests: int("max_guests"),
  minOrderPence: int("min_order_pence"),
  imageId: ref("image_id").references(() => images.id, { onDelete: "set null" }),
  active: boolean("active").notNull().default(false),
  sortOrder: int("sort_order").notNull().default(0),
});

export const packageItems = mysqlTable("package_items", {
  id: id(),
  packageId: ref("package_id").notNull().references(() => packages.id, { onDelete: "cascade" }),
  productId: ref("product_id").references(() => products.id, { onDelete: "set null" }),
  label: varchar("label", { length: 200 }),
  quantity: int("quantity").notNull().default(1),
});

// ───────────── Delivery ─────────────
export const deliveryZones = mysqlTable("delivery_zones", {
  id: id(),
  name: varchar("name", { length: 120 }).notNull(),
  postcodes: text("postcodes").notNull(), // "N3,N2,N12"
  feePence: int("fee_pence"), // null → zone not bookable
  minOrderPence: int("min_order_pence"),
  active: boolean("active").notNull().default(true),
  sortOrder: int("sort_order").notNull().default(0),
});

export const deliverySlots = mysqlTable("delivery_slots", {
  id: id(),
  dayOfWeek: int("day_of_week").notNull(), // 0 = Sunday
  startTime: varchar("start_time", { length: 5 }).notNull(), // "11:30" London time
  endTime: varchar("end_time", { length: 5 }).notNull(),
  capacity: int("capacity").notNull().default(2),
  active: boolean("active").notNull().default(true),
});

export const blackoutDates = mysqlTable("blackout_dates", {
  id: id(),
  date: date("date", { mode: "string" }).notNull().unique(),
  reason: varchar("reason", { length: 200 }),
});

export const drivers = mysqlTable("drivers", {
  id: id(),
  name: varchar("name", { length: 120 }).notNull(),
  phone: varchar("phone", { length: 40 }),
  active: boolean("active").notNull().default(true),
  isDemo: boolean("is_demo").notNull().default(false),
});

// ───────────── Customers, orders & payments ─────────────
export const customers = mysqlTable("customers", {
  id: id(),
  name: varchar("name", { length: 160 }).notNull(),
  email: varchar("email", { length: 191 }).notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  organisation: varchar("organisation", { length: 200 }),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: now("created_at"),
}, (t) => [index("customers_email_idx").on(t.email)]);

export const orders = mysqlTable("orders", {
  id: id(),
  reference: varchar("reference", { length: 20 }).notNull().unique(),
  trackingToken: varchar("tracking_token", { length: 64 }).notNull().unique(),
  customerId: ref("customer_id").notNull().references(() => customers.id),
  eventType: varchar("event_type", { length: 40 }).notNull(),
  guests: int("guests"),
  status: mysqlEnum("status", ORDER_STATUSES).notNull().default("RECEIVED"),
  paymentStatus: mysqlEnum("payment_status", PAYMENT_STATUSES).notNull().default("UNPAID"),
  requiresManualConfirmation: boolean("requires_manual_confirmation").notNull().default(false),
  approvedAt: datetime("approved_at", { mode: "date" }),
  deliveryDate: date("delivery_date", { mode: "string" }).notNull(),
  slotId: ref("slot_id").references(() => deliverySlots.id, { onDelete: "set null" }),
  slotLabel: varchar("slot_label", { length: 40 }).notNull(),
  deliveryStart: datetime("delivery_start", { mode: "date" }).notNull(),
  zoneId: ref("zone_id").references(() => deliveryZones.id, { onDelete: "set null" }),
  addressLine1: varchar("address_line1", { length: 200 }).notNull(),
  addressLine2: varchar("address_line2", { length: 200 }),
  town: varchar("town", { length: 100 }).notNull(),
  postcode: varchar("postcode", { length: 12 }).notNull(),
  deliveryInstructions: text("delivery_instructions"),
  orderNotes: text("order_notes"),
  dietaryNotes: text("dietary_notes"),
  subtotalPence: int("subtotal_pence").notNull(),
  deliveryFeePence: int("delivery_fee_pence").notNull(),
  discountPence: int("discount_pence").notNull().default(0),
  totalPence: int("total_pence").notNull(),
  discountCode: varchar("discount_code", { length: 40 }),
  isDemo: boolean("is_demo").notNull().default(false),
  holdExpiresAt: datetime("hold_expires_at", { mode: "date" }),
  cancelReason: text("cancel_reason"),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
}, (t) => [
  index("orders_slot_idx").on(t.deliveryDate, t.slotId),
  index("orders_status_idx").on(t.status),
  index("orders_created_idx").on(t.createdAt),
]);

export const orderItems = mysqlTable("order_items", {
  id: id(),
  orderId: ref("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  productId: ref("product_id").references(() => products.id, { onDelete: "set null" }),
  optionId: ref("option_id").references(() => productOptions.id, { onDelete: "set null" }),
  packageId: ref("package_id").references(() => packages.id, { onDelete: "set null" }),
  name: varchar("name", { length: 200 }).notNull(),
  optionName: varchar("option_name", { length: 120 }),
  unitPricePence: int("unit_price_pence").notNull(),
  quantity: int("quantity").notNull(),
  lineTotalPence: int("line_total_pence").notNull(),
});

export const orderNotes = mysqlTable("order_notes", {
  id: id(),
  orderId: ref("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  userId: ref("user_id").references(() => users.id, { onDelete: "set null" }),
  body: text("body").notNull(),
  createdAt: now("created_at"),
});

export const orderStatusEvents = mysqlTable("order_status_events", {
  id: id(),
  orderId: ref("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  status: mysqlEnum("status", ORDER_STATUSES).notNull(),
  userId: ref("user_id").references(() => users.id, { onDelete: "set null" }),
  note: text("note"),
  createdAt: now("created_at"),
});

export const payments = mysqlTable("payments", {
  id: id(),
  orderId: ref("order_id").notNull().references(() => orders.id, { onDelete: "cascade" }),
  method: varchar("method", { length: 20 }).notNull().default("stripe"), // stripe | bank_transfer
  stripeSessionId: varchar("stripe_session_id", { length: 255 }).unique(), // null for bank transfers
  reference: varchar("reference", { length: 120 }), // bank transfer reference / note
  recordedById: ref("recorded_by_id").references(() => users.id, { onDelete: "set null" }),
  stripePaymentIntentId: varchar("stripe_payment_intent_id", { length: 255 }),
  amountPence: int("amount_pence").notNull(),
  status: mysqlEnum("status", PAYMENT_STATUSES).notNull().default("PENDING"),
  failureMessage: text("failure_message"),
  createdAt: now("created_at"),
  updatedAt: now("updated_at"),
});

export const refunds = mysqlTable("refunds", {
  id: id(),
  paymentId: ref("payment_id").notNull().references(() => payments.id, { onDelete: "cascade" }),
  stripeRefundId: varchar("stripe_refund_id", { length: 255 }).unique(),
  amountPence: int("amount_pence").notNull(),
  reason: text("reason"),
  userId: ref("user_id").references(() => users.id, { onDelete: "set null" }),
  createdAt: now("created_at"),
});

// Every processed Stripe webhook event id — guarantees idempotency
export const stripeEvents = mysqlTable("stripe_events", {
  id: varchar("id", { length: 255 }).primaryKey(),
  type: varchar("type", { length: 100 }).notNull(),
  processedAt: now("processed_at"),
});

export const discountCodes = mysqlTable("discount_codes", {
  id: id(),
  code: varchar("code", { length: 40 }).notNull().unique(),
  percentOff: int("percent_off"),
  amountOffPence: int("amount_off_pence"),
  minOrderPence: int("min_order_pence"),
  validFrom: datetime("valid_from", { mode: "date" }),
  validTo: datetime("valid_to", { mode: "date" }),
  maxUses: int("max_uses"),
  uses: int("uses").notNull().default(0),
  active: boolean("active").notNull().default(true),
});

export const deliveryAssignments = mysqlTable("delivery_assignments", {
  id: id(),
  orderId: ref("order_id").notNull().unique().references(() => orders.id, { onDelete: "cascade" }),
  driverId: ref("driver_id").references(() => drivers.id, { onDelete: "set null" }),
  status: mysqlEnum("status", DELIVERY_STATUSES).notNull().default("UNASSIGNED"),
  assignedById: ref("assigned_by_id").references(() => users.id, { onDelete: "set null" }),
  notes: text("notes"),
  updatedAt: now("updated_at"),
});

// ───────────── Enquiries, email, training ─────────────
export const enquiries = mysqlTable("enquiries", {
  id: id(),
  customerId: ref("customer_id").references(() => customers.id, { onDelete: "set null" }),
  name: varchar("name", { length: 160 }).notNull(),
  organisation: varchar("organisation", { length: 200 }),
  email: varchar("email", { length: 191 }).notNull(),
  phone: varchar("phone", { length: 40 }).notNull(),
  eventType: varchar("event_type", { length: 40 }).notNull(),
  serviceType: varchar("service_type", { length: 20 }).notNull().default("delivery"),
  eventDate: date("event_date", { mode: "string" }),
  deliveryTime: varchar("delivery_time", { length: 40 }),
  address: text("address"),
  guests: int("guests"),
  pizzaEstimate: varchar("pizza_estimate", { length: 200 }),
  dietary: text("dietary"),
  message: text("message"),
  status: mysqlEnum("status", ENQUIRY_STATUSES).notNull().default("NEW"),
  isDemo: boolean("is_demo").notNull().default(false),
  createdAt: now("created_at"),
});

export const emailLogs = mysqlTable("email_logs", {
  id: id(),
  to: varchar("to_address", { length: 191 }).notNull(),
  subject: varchar("subject", { length: 255 }).notNull(),
  template: varchar("template", { length: 60 }).notNull(),
  status: varchar("status", { length: 30 }).notNull(), // sent | failed | skipped_demo | not_configured
  error: text("error"),
  orderId: ref("order_id").references(() => orders.id, { onDelete: "set null" }),
  createdAt: now("created_at"),
});

export const trainingProgress = mysqlTable("training_progress", {
  id: id(),
  userId: ref("user_id").notNull().references(() => users.id, { onDelete: "cascade" }),
  moduleKey: varchar("module_key", { length: 40 }).notNull(),
  completedAt: now("completed_at"),
}, (t) => [uniqueIndex("training_user_module").on(t.userId, t.moduleKey)]);

// ───────────── Relations ─────────────
export const productsRelations = relations(products, ({ one, many }) => ({
  category: one(categories, { fields: [products.categoryId], references: [categories.id] }),
  options: many(productOptions),
}));
export const productOptionsRelations = relations(productOptions, ({ one }) => ({
  product: one(products, { fields: [productOptions.productId], references: [products.id] }),
}));
export const categoriesRelations = relations(categories, ({ many }) => ({ products: many(products) }));
export const packagesRelations = relations(packages, ({ many }) => ({ items: many(packageItems) }));
export const packageItemsRelations = relations(packageItems, ({ one }) => ({
  package: one(packages, { fields: [packageItems.packageId], references: [packages.id] }),
  product: one(products, { fields: [packageItems.productId], references: [products.id] }),
}));
export const ordersRelations = relations(orders, ({ one, many }) => ({
  customer: one(customers, { fields: [orders.customerId], references: [customers.id] }),
  slot: one(deliverySlots, { fields: [orders.slotId], references: [deliverySlots.id] }),
  zone: one(deliveryZones, { fields: [orders.zoneId], references: [deliveryZones.id] }),
  items: many(orderItems),
  notes: many(orderNotes),
  events: many(orderStatusEvents),
  payments: many(payments),
  assignment: one(deliveryAssignments, { fields: [orders.id], references: [deliveryAssignments.orderId] }),
}));
export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, { fields: [orderItems.orderId], references: [orders.id] }),
}));
export const orderNotesRelations = relations(orderNotes, ({ one }) => ({
  order: one(orders, { fields: [orderNotes.orderId], references: [orders.id] }),
  user: one(users, { fields: [orderNotes.userId], references: [users.id] }),
}));
export const orderStatusEventsRelations = relations(orderStatusEvents, ({ one }) => ({
  order: one(orders, { fields: [orderStatusEvents.orderId], references: [orders.id] }),
  user: one(users, { fields: [orderStatusEvents.userId], references: [users.id] }),
}));
export const paymentsRelations = relations(payments, ({ one, many }) => ({
  order: one(orders, { fields: [payments.orderId], references: [orders.id] }),
  refunds: many(refunds),
}));
export const refundsRelations = relations(refunds, ({ one }) => ({
  payment: one(payments, { fields: [refunds.paymentId], references: [payments.id] }),
}));
export const customersRelations = relations(customers, ({ many }) => ({ orders: many(orders) }));
export const deliveryAssignmentsRelations = relations(deliveryAssignments, ({ one }) => ({
  order: one(orders, { fields: [deliveryAssignments.orderId], references: [orders.id] }),
  driver: one(drivers, { fields: [deliveryAssignments.driverId], references: [drivers.id] }),
}));
