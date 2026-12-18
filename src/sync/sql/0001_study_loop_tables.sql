CREATE TABLE `cards` (
	`id` text PRIMARY KEY NOT NULL,
	`deck_id` text NOT NULL,
	`member_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text,
	`front_text` text,
	`back_text` text,
	`note` text,
	`rank` text NOT NULL,
	FOREIGN KEY (`deck_id`) REFERENCES `decks`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `cards_member` ON `cards` (`member_id`);--> statement-breakpoint
CREATE INDEX `cards_deck_rank` ON `cards` (`deck_id`,`rank`,`id`);--> statement-breakpoint
CREATE TABLE `decks` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text,
	`title` text,
	`description` text,
	`is_public` integer DEFAULT false NOT NULL,
	`has_image` integer DEFAULT false,
	`tags` text,
	`study_config` text,
	`cover_config` text DEFAULT '{"palette":"blue","pattern":"diagonal-stripes","icon":"symbol-spades"}',
	`card_attributes` text,
	`rank` real NOT NULL
);
--> statement-breakpoint
CREATE INDEX `decks_member` ON `decks` (`member_id`);--> statement-breakpoint
CREATE TABLE `review_logs` (
	`id` text PRIMARY KEY NOT NULL,
	`card_id` text NOT NULL,
	`member_id` text NOT NULL,
	`created_at` text NOT NULL,
	`rating` integer NOT NULL,
	`state` integer NOT NULL,
	`due` text NOT NULL,
	`review` text NOT NULL,
	`stability` real,
	`difficulty` real,
	`swipe_straightness` real,
	`swipe_velocity` real,
	`scheduled_days` integer,
	`answer_ms` integer,
	`flip_backs` integer,
	`think_ms` integer,
	`help_used` integer,
	`swipe_crossed_fail` integer,
	`session_id` text,
	FOREIGN KEY (`card_id`) REFERENCES `cards`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE UNIQUE INDEX `review_logs_member_card_review` ON `review_logs` (`member_id`,`card_id`,`review`);--> statement-breakpoint
CREATE INDEX `review_logs_member_review` ON `review_logs` (`member_id`,`review`);--> statement-breakpoint
CREATE INDEX `review_logs_card` ON `review_logs` (`card_id`);--> statement-breakpoint
CREATE INDEX `review_logs_session` ON `review_logs` (`session_id`);--> statement-breakpoint
CREATE TABLE `reviews` (
	`card_id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`created_at` text NOT NULL,
	`due` text,
	`last_review` text,
	`difficulty` real,
	`stability` real,
	`elapsed_days` integer,
	`lapses` integer,
	`learning_steps` integer,
	`reps` integer,
	`scheduled_days` integer,
	`state` integer DEFAULT 2 NOT NULL,
	FOREIGN KEY (`card_id`) REFERENCES `cards`(`id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `reviews_member_due` ON `reviews` (`member_id`,`due`);