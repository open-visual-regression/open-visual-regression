-- ovr:no-transaction
DROP INDEX CONCURRENTLY IF EXISTS "flaky_snapshots_latestChangeSnapshotId_idx";--> statement-breakpoint
CREATE INDEX CONCURRENTLY "flaky_snapshots_latestChangeSnapshotId_idx" ON "flaky_snapshots" USING btree ("latest_change_snapshot_id");--> statement-breakpoint
ALTER TABLE "flaky_snapshots" VALIDATE CONSTRAINT "flaky_snapshots_latest_change_snapshot_id_snapshots_id_fk";