CREATE TYPE "public"."snapshot_media_type" AS ENUM('image', 'video');--> statement-breakpoint
ALTER TYPE "public"."build_type" ADD VALUE 'media' BEFORE 'storybook';--> statement-breakpoint
ALTER TYPE "public"."build_type" ADD VALUE 'playwright' BEFORE 'storybook';--> statement-breakpoint
ALTER TABLE "snapshots" ADD COLUMN "media_type" "snapshot_media_type" DEFAULT 'image' NOT NULL;--> statement-breakpoint
ALTER TABLE "snapshots" ADD COLUMN "video_path" text;