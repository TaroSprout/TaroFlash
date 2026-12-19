CREATE TABLE `card_mods` (
	`id` text PRIMARY KEY NOT NULL,
	`card_id` text NOT NULL,
	`member_id` text NOT NULL,
	`created_at` text NOT NULL,
	`key` text NOT NULL,
	`temporary` integer NOT NULL,
	FOREIGN KEY (`card_id`) REFERENCES `cards`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `card_mods_card_key` ON `card_mods` (`card_id`,`key`);--> statement-breakpoint
CREATE INDEX `card_mods_member` ON `card_mods` (`member_id`);--> statement-breakpoint
CREATE TABLE `runs` (
	`member_id` text PRIMARY KEY NOT NULL,
	`stage` integer DEFAULT 1 NOT NULL,
	`tier` integer DEFAULT 0 NOT NULL,
	`moons` text DEFAULT '[]' NOT NULL,
	`updated_at` text NOT NULL
);
--> statement-breakpoint
CREATE TABLE `study_sessions` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`created_at` text NOT NULL,
	`closed_at` text,
	`round_target` real,
	`round_score` real,
	`round_cleared` integer,
	`round_stage` integer,
	`round_recorded_at` text,
	`chosen_moon` text
);
--> statement-breakpoint
CREATE INDEX `study_sessions_member` ON `study_sessions` (`member_id`);