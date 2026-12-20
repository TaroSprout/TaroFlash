CREATE TABLE `unsent_undo` (
	`position` integer PRIMARY KEY AUTOINCREMENT NOT NULL,
	`change_id` text NOT NULL,
	`table_name` text NOT NULL,
	`op` text NOT NULL,
	`key` text NOT NULL,
	`row` text,
	FOREIGN KEY (`change_id`) REFERENCES `unsent_changes`(`change_id`) ON UPDATE no action ON DELETE cascade
);
--> statement-breakpoint
CREATE INDEX `unsent_undo_change` ON `unsent_undo` (`change_id`);