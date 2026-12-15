CREATE TYPE "public"."reduced_motion" AS ENUM('reduce', 'no-preference');--> statement-breakpoint
ALTER TABLE "build_extract_defaults" ADD COLUMN "reduced_motion" "reduced_motion" DEFAULT 'no-preference' NOT NULL;--> statement-breakpoint
ALTER TABLE "snapshots" ADD COLUMN "reduced_motion" "reduced_motion" DEFAULT 'no-preference' NOT NULL;