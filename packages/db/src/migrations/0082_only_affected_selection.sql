CREATE TYPE "public"."affected_mode" AS ENUM('all', 'subset', 'disabled');--> statement-breakpoint
ALTER TABLE "builds" ADD COLUMN "affected_mode" "affected_mode";--> statement-breakpoint
ALTER TABLE "builds" ADD COLUMN "affected_reason" text;--> statement-breakpoint
ALTER TABLE "builds" ADD COLUMN "affected_trigger" text;