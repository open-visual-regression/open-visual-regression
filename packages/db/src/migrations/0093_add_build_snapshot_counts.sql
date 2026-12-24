CREATE TYPE "public"."snapshot_throughput_status" AS ENUM('queued', 'processing', 'unchanged', 'auto_approved', 'needs_review', 'error', 'canceled', 'skipped');--> statement-breakpoint
CREATE TABLE "build_snapshot_counts" (
	"build_id" uuid NOT NULL,
	"status" "snapshot_throughput_status" NOT NULL,
	"count" integer NOT NULL,
	CONSTRAINT "build_snapshot_counts_build_id_status_pk" PRIMARY KEY("build_id","status")
);
--> statement-breakpoint
ALTER TABLE "build_snapshot_counts" ADD CONSTRAINT "build_snapshot_counts_build_id_builds_id_fk" FOREIGN KEY ("build_id") REFERENCES "public"."builds"("id") ON DELETE cascade ON UPDATE no action;