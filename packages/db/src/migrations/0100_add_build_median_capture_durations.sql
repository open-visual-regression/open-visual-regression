CREATE TABLE "build_median_capture_durations" (
	"build_id" uuid NOT NULL,
	"browser" varchar(50) NOT NULL,
	"viewport_width" integer NOT NULL,
	"viewport_height" integer NOT NULL,
	"capture_duration_ms" integer NOT NULL,
	CONSTRAINT "build_median_capture_durations_pk" PRIMARY KEY("build_id","browser","viewport_width","viewport_height")
);
--> statement-breakpoint
ALTER TABLE "build_median_capture_durations" ADD CONSTRAINT "build_median_capture_durations_build_id_builds_id_fk" FOREIGN KEY ("build_id") REFERENCES "public"."builds"("id") ON DELETE cascade ON UPDATE no action;