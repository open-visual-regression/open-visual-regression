CREATE TABLE "build_capture_durations" (
	"build_id" uuid NOT NULL,
	"duration_ms" integer NOT NULL,
	"count" integer NOT NULL,
	CONSTRAINT "build_capture_durations_build_id_duration_ms_pk" PRIMARY KEY("build_id","duration_ms")
);
--> statement-breakpoint
ALTER TABLE "build_capture_durations" ADD CONSTRAINT "build_capture_durations_build_id_builds_id_fk" FOREIGN KEY ("build_id") REFERENCES "public"."builds"("id") ON DELETE cascade ON UPDATE no action;