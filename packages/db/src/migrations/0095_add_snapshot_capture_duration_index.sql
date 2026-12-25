-- ovr:no-transaction
DROP INDEX CONCURRENTLY IF EXISTS "snapshots_buildId_captureDurationMs_idx";--> statement-breakpoint
CREATE INDEX CONCURRENTLY "snapshots_buildId_captureDurationMs_idx" ON "snapshots" USING btree ("build_id","capture_duration_ms");