-- ovr:no-transaction
DROP INDEX CONCURRENTLY IF EXISTS "snapshots_completedAt_idx";--> statement-breakpoint
CREATE INDEX CONCURRENTLY "snapshots_completedAt_idx" ON "snapshots" USING btree ("completed_at");
