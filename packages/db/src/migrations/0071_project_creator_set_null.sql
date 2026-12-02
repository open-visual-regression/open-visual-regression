-- squawk-ignore ban-drop-constraint
ALTER TABLE "projects" DROP CONSTRAINT "projects_creator_id_user_id_fk";
--> statement-breakpoint
-- squawk-ignore ban-drop-not-null
ALTER TABLE "projects" ALTER COLUMN "creator_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "projects" ADD CONSTRAINT "projects_creator_id_user_id_fk" FOREIGN KEY ("creator_id") REFERENCES "public"."user"("id") ON DELETE set null ON UPDATE no action NOT VALID;