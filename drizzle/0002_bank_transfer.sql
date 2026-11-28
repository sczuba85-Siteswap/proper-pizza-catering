ALTER TABLE `payments` MODIFY COLUMN `stripe_session_id` varchar(255);--> statement-breakpoint
ALTER TABLE `payments` ADD `method` varchar(20) DEFAULT 'stripe' NOT NULL;--> statement-breakpoint
ALTER TABLE `payments` ADD `reference` varchar(120);--> statement-breakpoint
ALTER TABLE `payments` ADD `recorded_by_id` varchar(36);--> statement-breakpoint
ALTER TABLE `payments` ADD CONSTRAINT `payments_recorded_by_id_users_id_fk` FOREIGN KEY (`recorded_by_id`) REFERENCES `users`(`id`) ON DELETE set null ON UPDATE no action;