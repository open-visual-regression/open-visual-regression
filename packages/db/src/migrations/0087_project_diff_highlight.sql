CREATE TYPE "public"."diff_highlight" AS ENUM('exact', 'smart');--> statement-breakpoint
ALTER TABLE "projects" ADD COLUMN "diff_highlight" "diff_highlight" DEFAULT 'exact' NOT NULL;--> statement-breakpoint
-- Keep the highlight that admins chose for the whole organization on every existing project. The
-- settings row stays, so the previous release keeps reading it while a deploy rolls out.
UPDATE "projects" SET "diff_highlight" = 'smart'
WHERE EXISTS (
  SELECT 1 FROM "settings" WHERE "key" = 'diff_images' AND "value"->>'highlight' = 'smart'
);
