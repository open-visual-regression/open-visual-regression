CREATE TYPE "public"."diff_highlight" AS ENUM('exact', 'smart');--> statement-breakpoint
ALTER TABLE "snapshots" ADD COLUMN "diff_highlight" "diff_highlight";