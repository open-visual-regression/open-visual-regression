-- Replaces ON DELETE cascade with set null, so deleting a user no longer deletes the builds
-- uploaded with their API keys or the baselines they approved.
-- squawk-ignore ban-drop-constraint
ALTER TABLE "baselines" DROP CONSTRAINT "baselines_approved_by_user_id_fk";
--> statement-breakpoint
-- squawk-ignore ban-drop-constraint
ALTER TABLE "builds" DROP CONSTRAINT "builds_created_by_user_id_fk";
--> statement-breakpoint
-- squawk-ignore ban-drop-not-null
ALTER TABLE "baselines" ALTER COLUMN "approved_by" DROP NOT NULL;--> statement-breakpoint
-- squawk-ignore ban-drop-not-null
ALTER TABLE "builds" ALTER COLUMN "created_by" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "baselines" ADD CONSTRAINT "baselines_approved_by_user_id_fk" FOREIGN KEY ("approved_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action NOT VALID;--> statement-breakpoint
ALTER TABLE "builds" ADD CONSTRAINT "builds_created_by_user_id_fk" FOREIGN KEY ("created_by") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action NOT VALID;
