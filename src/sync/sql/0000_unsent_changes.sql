CREATE TABLE `unsent_changes` (
	`position` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`change_id` text NOT NULL,
	`member_id` text NOT NULL,
	`write_name` text NOT NULL,
	`format` integer NOT NULL,
	`args` text NOT NULL
);
--> statement-breakpoint
CREATE UNIQUE INDEX `unsent_changes_change_id_unique` ON `unsent_changes` (`change_id`);--> statement-breakpoint
CREATE INDEX `unsent_changes_member` ON `unsent_changes` (`member_id`,`position`);