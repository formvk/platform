CREATE TABLE "app_stats" (
	"id" integer PRIMARY KEY NOT NULL,
	"users" integer NOT NULL,
	"forms" integer NOT NULL,
	"submissions" integer NOT NULL
);
--> statement-breakpoint
CREATE TABLE "workspace_members" (
	"user_id" integer PRIMARY KEY NOT NULL,
	"role" integer NOT NULL,
	"joined_at" text NOT NULL,
	"deleted_at" text
);
--> statement-breakpoint
INSERT INTO "app_stats" ("id", "users", "forms", "submissions") VALUES (1, 128, 36, 12048) ON CONFLICT ("id") DO NOTHING;
