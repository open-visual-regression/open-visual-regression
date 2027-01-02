CREATE TYPE "public"."snapshot_retry_result" AS ENUM('reproduced', 'flaked', 'baseline_flaked', 'unstable', 'failed');--> statement-breakpoint
CREATE TABLE "snapshot_retries" (
	"id" uuid PRIMARY KEY NOT NULL,
	"snapshot_id" uuid NOT NULL,
	"result" "snapshot_retry_result",
	"image_path" text,
	"created_at" timestamp DEFAULT now() NOT NULL,
	CONSTRAINT "snapshot_retries_snapshot_id_unique" UNIQUE("snapshot_id")
);
--> statement-breakpoint
ALTER TABLE "snapshot_retries" ADD CONSTRAINT "snapshot_retries_snapshot_id_snapshots_id_fk" FOREIGN KEY ("snapshot_id") REFERENCES "public"."snapshots"("id") ON DELETE cascade ON UPDATE no action;