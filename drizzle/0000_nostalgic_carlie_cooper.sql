CREATE TABLE `audit_logs` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36),
	`action` varchar(80) NOT NULL,
	`entity` varchar(60),
	`entity_id` varchar(60),
	`details` json,
	`ip` varchar(64),
	`is_demo` boolean NOT NULL DEFAULT false,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `audit_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `blackout_dates` (
	`id` varchar(36) NOT NULL,
	`date` date NOT NULL,
	`reason` varchar(200),
	CONSTRAINT `blackout_dates_id` PRIMARY KEY(`id`),
	CONSTRAINT `blackout_dates_date_unique` UNIQUE(`date`)
);
--> statement-breakpoint
CREATE TABLE `categories` (
	`id` varchar(36) NOT NULL,
	`name` varchar(120) NOT NULL,
	`slug` varchar(140) NOT NULL,
	`description` text,
	`parent_id` varchar(36),
	`sort_order` int NOT NULL DEFAULT 0,
	`active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `categories_id` PRIMARY KEY(`id`),
	CONSTRAINT `categories_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `customers` (
	`id` varchar(36) NOT NULL,
	`name` varchar(160) NOT NULL,
	`email` varchar(191) NOT NULL,
	`phone` varchar(40) NOT NULL,
	`organisation` varchar(200),
	`is_demo` boolean NOT NULL DEFAULT false,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `customers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `delivery_assignments` (
	`id` varchar(36) NOT NULL,
	`order_id` varchar(36) NOT NULL,
	`driver_id` varchar(36),
	`status` enum('UNASSIGNED','SCHEDULED','OUT_FOR_DELIVERY','DELIVERED','FAILED') NOT NULL DEFAULT 'UNASSIGNED',
	`assigned_by_id` varchar(36),
	`notes` text,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `delivery_assignments_id` PRIMARY KEY(`id`),
	CONSTRAINT `delivery_assignments_order_id_unique` UNIQUE(`order_id`)
);
--> statement-breakpoint
CREATE TABLE `delivery_slots` (
	`id` varchar(36) NOT NULL,
	`day_of_week` int NOT NULL,
	`start_time` varchar(5) NOT NULL,
	`end_time` varchar(5) NOT NULL,
	`capacity` int NOT NULL DEFAULT 2,
	`active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `delivery_slots_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `delivery_zones` (
	`id` varchar(36) NOT NULL,
	`name` varchar(120) NOT NULL,
	`postcodes` text NOT NULL,
	`fee_pence` int,
	`min_order_pence` int,
	`active` boolean NOT NULL DEFAULT true,
	`sort_order` int NOT NULL DEFAULT 0,
	CONSTRAINT `delivery_zones_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `discount_codes` (
	`id` varchar(36) NOT NULL,
	`code` varchar(40) NOT NULL,
	`percent_off` int,
	`amount_off_pence` int,
	`min_order_pence` int,
	`valid_from` datetime,
	`valid_to` datetime,
	`max_uses` int,
	`uses` int NOT NULL DEFAULT 0,
	`active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `discount_codes_id` PRIMARY KEY(`id`),
	CONSTRAINT `discount_codes_code_unique` UNIQUE(`code`)
);
--> statement-breakpoint
CREATE TABLE `drivers` (
	`id` varchar(36) NOT NULL,
	`name` varchar(120) NOT NULL,
	`phone` varchar(40),
	`active` boolean NOT NULL DEFAULT true,
	`is_demo` boolean NOT NULL DEFAULT false,
	CONSTRAINT `drivers_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `email_logs` (
	`id` varchar(36) NOT NULL,
	`to_address` varchar(191) NOT NULL,
	`subject` varchar(255) NOT NULL,
	`template` varchar(60) NOT NULL,
	`status` varchar(30) NOT NULL,
	`error` text,
	`order_id` varchar(36),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `email_logs_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `enquiries` (
	`id` varchar(36) NOT NULL,
	`customer_id` varchar(36),
	`name` varchar(160) NOT NULL,
	`organisation` varchar(200),
	`email` varchar(191) NOT NULL,
	`phone` varchar(40) NOT NULL,
	`event_type` varchar(40) NOT NULL,
	`event_date` date,
	`delivery_time` varchar(40),
	`address` text,
	`guests` int,
	`pizza_estimate` varchar(200),
	`dietary` text,
	`message` text,
	`status` enum('NEW','CONTACTED','QUOTED','CONVERTED','CLOSED') NOT NULL DEFAULT 'NEW',
	`is_demo` boolean NOT NULL DEFAULT false,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `enquiries_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `images` (
	`id` varchar(36) NOT NULL,
	`mime` varchar(40) NOT NULL,
	`data` longblob NOT NULL,
	`width` int,
	`height` int,
	`alt` varchar(255),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `images_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `order_items` (
	`id` varchar(36) NOT NULL,
	`order_id` varchar(36) NOT NULL,
	`product_id` varchar(36),
	`option_id` varchar(36),
	`package_id` varchar(36),
	`name` varchar(200) NOT NULL,
	`option_name` varchar(120),
	`unit_price_pence` int NOT NULL,
	`quantity` int NOT NULL,
	`line_total_pence` int NOT NULL,
	CONSTRAINT `order_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `order_notes` (
	`id` varchar(36) NOT NULL,
	`order_id` varchar(36) NOT NULL,
	`user_id` varchar(36),
	`body` text NOT NULL,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `order_notes_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `order_status_events` (
	`id` varchar(36) NOT NULL,
	`order_id` varchar(36) NOT NULL,
	`status` enum('RECEIVED','AWAITING_CONFIRMATION','PAYMENT_CONFIRMED','ACCEPTED','PREPARING','READY_FOR_DISPATCH','OUT_FOR_DELIVERY','COMPLETED','CANCELLED','REJECTED') NOT NULL,
	`user_id` varchar(36),
	`note` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `order_status_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `orders` (
	`id` varchar(36) NOT NULL,
	`reference` varchar(20) NOT NULL,
	`tracking_token` varchar(64) NOT NULL,
	`customer_id` varchar(36) NOT NULL,
	`event_type` varchar(40) NOT NULL,
	`guests` int,
	`status` enum('RECEIVED','AWAITING_CONFIRMATION','PAYMENT_CONFIRMED','ACCEPTED','PREPARING','READY_FOR_DISPATCH','OUT_FOR_DELIVERY','COMPLETED','CANCELLED','REJECTED') NOT NULL DEFAULT 'RECEIVED',
	`payment_status` enum('UNPAID','PENDING','PAID','FAILED','REFUNDED','PARTIALLY_REFUNDED') NOT NULL DEFAULT 'UNPAID',
	`requires_manual_confirmation` boolean NOT NULL DEFAULT false,
	`approved_at` datetime,
	`delivery_date` date NOT NULL,
	`slot_id` varchar(36),
	`slot_label` varchar(40) NOT NULL,
	`delivery_start` datetime NOT NULL,
	`zone_id` varchar(36),
	`address_line1` varchar(200) NOT NULL,
	`address_line2` varchar(200),
	`town` varchar(100) NOT NULL,
	`postcode` varchar(12) NOT NULL,
	`delivery_instructions` text,
	`order_notes` text,
	`dietary_notes` text,
	`subtotal_pence` int NOT NULL,
	`delivery_fee_pence` int NOT NULL,
	`discount_pence` int NOT NULL DEFAULT 0,
	`total_pence` int NOT NULL,
	`discount_code` varchar(40),
	`is_demo` boolean NOT NULL DEFAULT false,
	`hold_expires_at` datetime,
	`cancel_reason` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `orders_id` PRIMARY KEY(`id`),
	CONSTRAINT `orders_reference_unique` UNIQUE(`reference`),
	CONSTRAINT `orders_tracking_token_unique` UNIQUE(`tracking_token`)
);
--> statement-breakpoint
CREATE TABLE `package_items` (
	`id` varchar(36) NOT NULL,
	`package_id` varchar(36) NOT NULL,
	`product_id` varchar(36),
	`label` varchar(200),
	`quantity` int NOT NULL DEFAULT 1,
	CONSTRAINT `package_items_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `packages` (
	`id` varchar(36) NOT NULL,
	`name` varchar(160) NOT NULL,
	`slug` varchar(180) NOT NULL,
	`summary` text,
	`serving_assumption` text,
	`pricing` enum('FIXED','PER_HEAD','QUOTE') NOT NULL DEFAULT 'QUOTE',
	`price_pence` int,
	`min_guests` int,
	`max_guests` int,
	`min_order_pence` int,
	`image_id` varchar(36),
	`active` boolean NOT NULL DEFAULT false,
	`sort_order` int NOT NULL DEFAULT 0,
	CONSTRAINT `packages_id` PRIMARY KEY(`id`),
	CONSTRAINT `packages_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `payments` (
	`id` varchar(36) NOT NULL,
	`order_id` varchar(36) NOT NULL,
	`stripe_session_id` varchar(255) NOT NULL,
	`stripe_payment_intent_id` varchar(255),
	`amount_pence` int NOT NULL,
	`status` enum('UNPAID','PENDING','PAID','FAILED','REFUNDED','PARTIALLY_REFUNDED') NOT NULL DEFAULT 'PENDING',
	`failure_message` text,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `payments_id` PRIMARY KEY(`id`),
	CONSTRAINT `payments_stripe_session_id_unique` UNIQUE(`stripe_session_id`)
);
--> statement-breakpoint
CREATE TABLE `product_options` (
	`id` varchar(36) NOT NULL,
	`product_id` varchar(36) NOT NULL,
	`name` varchar(120) NOT NULL,
	`price_pence` int,
	`serves_note` varchar(120),
	`sort_order` int NOT NULL DEFAULT 0,
	`active` boolean NOT NULL DEFAULT true,
	CONSTRAINT `product_options_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `products` (
	`id` varchar(36) NOT NULL,
	`name` varchar(160) NOT NULL,
	`slug` varchar(180) NOT NULL,
	`description` text,
	`category_id` varchar(36) NOT NULL,
	`image_id` varchar(36),
	`published` boolean NOT NULL DEFAULT false,
	`available` boolean NOT NULL DEFAULT true,
	`featured` boolean NOT NULL DEFAULT false,
	`min_quantity` int NOT NULL DEFAULT 1,
	`dietary_labels` json,
	`dietary_verified` boolean NOT NULL DEFAULT false,
	`allergen_info` text,
	`allergens_approved` boolean NOT NULL DEFAULT false,
	`source_note` text,
	`sort_order` int NOT NULL DEFAULT 0,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `products_id` PRIMARY KEY(`id`),
	CONSTRAINT `products_slug_unique` UNIQUE(`slug`)
);
--> statement-breakpoint
CREATE TABLE `rate_limits` (
	`key` varchar(191) NOT NULL,
	`count` int NOT NULL,
	`window_end` datetime NOT NULL,
	CONSTRAINT `rate_limits_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE TABLE `refunds` (
	`id` varchar(36) NOT NULL,
	`payment_id` varchar(36) NOT NULL,
	`stripe_refund_id` varchar(255),
	`amount_pence` int NOT NULL,
	`reason` text,
	`user_id` varchar(36),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `refunds_id` PRIMARY KEY(`id`),
	CONSTRAINT `refunds_stripe_refund_id_unique` UNIQUE(`stripe_refund_id`)
);
--> statement-breakpoint
CREATE TABLE `sessions` (
	`id` varchar(36) NOT NULL,
	`token_hash` varchar(64) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`expires_at` datetime NOT NULL,
	`training_mode` boolean NOT NULL DEFAULT false,
	`ip` varchar(64),
	`user_agent` varchar(400),
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `sessions_id` PRIMARY KEY(`id`),
	CONSTRAINT `sessions_token_hash_unique` UNIQUE(`token_hash`)
);
--> statement-breakpoint
CREATE TABLE `settings` (
	`key` varchar(80) NOT NULL,
	`value` json NOT NULL,
	`updated_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `settings_key` PRIMARY KEY(`key`)
);
--> statement-breakpoint
CREATE TABLE `stripe_events` (
	`id` varchar(255) NOT NULL,
	`type` varchar(100) NOT NULL,
	`processed_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `stripe_events_id` PRIMARY KEY(`id`)
);
--> statement-breakpoint
CREATE TABLE `training_progress` (
	`id` varchar(36) NOT NULL,
	`user_id` varchar(36) NOT NULL,
	`module_key` varchar(40) NOT NULL,
	`completed_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `training_progress_id` PRIMARY KEY(`id`),
	CONSTRAINT `training_user_module` UNIQUE(`user_id`,`module_key`)
);
--> statement-breakpoint
CREATE TABLE `users` (
	`id` varchar(36) NOT NULL,
	`email` varchar(191) NOT NULL,
	`name` varchar(120) NOT NULL,
	`password_hash` varchar(100) NOT NULL,
	`role` enum('OWNER','OPERATOR') NOT NULL,
	`active` boolean NOT NULL DEFAULT true,
	`extra_permissions` json,
	`must_change_password` boolean NOT NULL DEFAULT true,
	`failed_logins` int NOT NULL DEFAULT 0,
	`locked_until` datetime,
	`last_login_at` datetime,
	`created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP,
	CONSTRAINT `users_id` PRIMARY KEY(`id`),
	CONSTRAINT `users_email_unique` UNIQUE(`email`)
);
--> statement-breakpoint
ALTER TABLE `audit_logs` ADD CONSTRAINT `audit_logs_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `delivery_assignments` ADD CONSTRAINT `delivery_assignments_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `delivery_assignments` ADD CONSTRAINT `delivery_assignments_driver_id_drivers_id_fk` FOREIGN KEY (`driver_id`) REFERENCES `drivers`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `delivery_assignments` ADD CONSTRAINT `delivery_assignments_assigned_by_id_users_id_fk` FOREIGN KEY (`assigned_by_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `email_logs` ADD CONSTRAINT `email_logs_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `enquiries` ADD CONSTRAINT `enquiries_customer_id_customers_id_fk` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_option_id_product_options_id_fk` FOREIGN KEY (`option_id`) REFERENCES `product_options`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_items` ADD CONSTRAINT `order_items_package_id_packages_id_fk` FOREIGN KEY (`package_id`) REFERENCES `packages`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_notes` ADD CONSTRAINT `order_notes_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_notes` ADD CONSTRAINT `order_notes_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_status_events` ADD CONSTRAINT `order_status_events_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `order_status_events` ADD CONSTRAINT `order_status_events_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_customer_id_customers_id_fk` FOREIGN KEY (`customer_id`) REFERENCES `customers`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_slot_id_delivery_slots_id_fk` FOREIGN KEY (`slot_id`) REFERENCES `delivery_slots`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `orders` ADD CONSTRAINT `orders_zone_id_delivery_zones_id_fk` FOREIGN KEY (`zone_id`) REFERENCES `delivery_zones`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `package_items` ADD CONSTRAINT `package_items_package_id_packages_id_fk` FOREIGN KEY (`package_id`) REFERENCES `packages`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `package_items` ADD CONSTRAINT `package_items_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `packages` ADD CONSTRAINT `packages_image_id_images_id_fk` FOREIGN KEY (`image_id`) REFERENCES `images`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_order_id_orders_id_fk` FOREIGN KEY (`order_id`) REFERENCES `orders`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `product_options` ADD CONSTRAINT `product_options_product_id_products_id_fk` FOREIGN KEY (`product_id`) REFERENCES `products`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `products` ADD CONSTRAINT `products_category_id_categories_id_fk` FOREIGN KEY (`category_id`) REFERENCES `categories`(`id`) ON DELETE no action ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `products` ADD CONSTRAINT `products_image_id_images_id_fk` FOREIGN KEY (`image_id`) REFERENCES `images`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_payment_id_payments_id_fk` FOREIGN KEY (`payment_id`) REFERENCES `payments`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `refunds` ADD CONSTRAINT `refunds_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `sessions` ADD CONSTRAINT `sessions_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE `training_progress` ADD CONSTRAINT `training_progress_user_id_users_id_fk` FOREIGN KEY (`user_id`) REFERENCES `users`(`id`) ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX `audit_created_idx` ON `audit_logs` (`created_at`);--> statement-breakpoint
CREATE INDEX `customers_email_idx` ON `customers` (`email`);--> statement-breakpoint
CREATE INDEX `orders_slot_idx` ON `orders` (`delivery_date`,`slot_id`);--> statement-breakpoint
CREATE INDEX `orders_status_idx` ON `orders` (`status`);--> statement-breakpoint
CREATE INDEX `orders_created_idx` ON `orders` (`created_at`);--> statement-breakpoint
CREATE INDEX `products_cat_idx` ON `products` (`category_id`);--> statement-breakpoint
CREATE INDEX `sessions_user_idx` ON `sessions` (`user_id`);