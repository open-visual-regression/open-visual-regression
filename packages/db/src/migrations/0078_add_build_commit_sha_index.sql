-- ovr:no-transaction
DROP INDEX CONCURRENTLY IF EXISTS "builds_commitSha_idx";--> statement-breakpoint
CREATE INDEX CONCURRENTLY "builds_commitSha_idx" ON "builds" USING btree ("commit_sha");
