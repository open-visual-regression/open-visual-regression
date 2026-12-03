-- ovr:no-transaction
ALTER TABLE "projects" VALIDATE CONSTRAINT "projects_creator_id_user_id_fk";--> statement-breakpoint
ALTER TABLE "builds" VALIDATE CONSTRAINT "builds_created_by_user_id_fk";--> statement-breakpoint
ALTER TABLE "baselines" VALIDATE CONSTRAINT "baselines_approved_by_user_id_fk";
