CREATE TABLE "commit_finalizations" (
	"id" uuid PRIMARY KEY NOT NULL,
	"organization_id" text NOT NULL,
	"commit_sha" varchar(64) NOT NULL,
	"finalized_at" timestamp DEFAULT now() NOT NULL
);
--> statement-breakpoint
-- Safe for the previous release: it only inserts rows, always with a build, and only a combined
-- status, which arrives in a later release, records one without.
-- squawk-ignore ban-drop-not-null
ALTER TABLE "git_status_publications" ALTER COLUMN "build_id" DROP NOT NULL;--> statement-breakpoint
ALTER TABLE "commit_finalizations" ADD CONSTRAINT "commit_finalizations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "commit_finalizations_organizationId_commitSha_uidx" ON "commit_finalizations" USING btree ("organization_id","commit_sha");