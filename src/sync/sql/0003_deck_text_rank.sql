PRAGMA foreign_keys=OFF;--> statement-breakpoint
CREATE TABLE `__new_decks` (
	`id` text PRIMARY KEY NOT NULL,
	`member_id` text NOT NULL,
	`created_at` text NOT NULL,
	`updated_at` text,
	`title` text,
	`description` text,
	`has_image` integer DEFAULT false,
	`tags` text,
	`study_config` text,
	`cover_config` text DEFAULT '{"palette":"blue","pattern":"diagonal-stripes","icon":"symbol-spades"}',
	`card_attributes` text,
	`rank` text NOT NULL
);
--> statement-breakpoint
INSERT INTO `__new_decks`("id", "member_id", "created_at", "updated_at", "title", "description", "has_image", "tags", "study_config", "cover_config", "card_attributes", "rank") SELECT "id", "member_id", "created_at", "updated_at", "title", "description", "has_image", "tags", "study_config", "cover_config", "card_attributes", "rank" FROM `decks`;--> statement-breakpoint
DROP TABLE `decks`;--> statement-breakpoint
ALTER TABLE `__new_decks` RENAME TO `decks`;--> statement-breakpoint
PRAGMA foreign_keys=ON;--> statement-breakpoint
CREATE INDEX `decks_member` ON `decks` (`member_id`);