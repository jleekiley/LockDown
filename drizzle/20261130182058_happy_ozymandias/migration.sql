CREATE TABLE `blocked_apps` (
	`packageName` text PRIMARY KEY,
	`appName` text NOT NULL,
	`enabled` integer DEFAULT true NOT NULL
);
