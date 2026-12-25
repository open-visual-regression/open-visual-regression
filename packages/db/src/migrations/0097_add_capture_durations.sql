CREATE TABLE "build_capture_durations" (
	"build_id" uuid NOT NULL,
	"duration_ms" integer NOT NULL,
	"count" integer NOT NULL,
	CONSTRAINT "build_capture_durations_build_id_duration_ms_pk" PRIMARY KEY("build_id","duration_ms")
);
--> statement-breakpoint
CREATE TABLE "daily_capture_durations" (
	"organization_id" text NOT NULL,
	"day" date NOT NULL,
	"duration_ms" integer NOT NULL,
	"count" integer NOT NULL,
	CONSTRAINT "daily_capture_durations_organization_id_day_duration_ms_pk" PRIMARY KEY("organization_id","day","duration_ms")
);
--> statement-breakpoint
ALTER TABLE "build_capture_durations" ADD CONSTRAINT "build_capture_durations_build_id_builds_id_fk" FOREIGN KEY ("build_id") REFERENCES "public"."builds"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "daily_capture_durations" ADD CONSTRAINT "daily_capture_durations_organization_id_organization_id_fk" FOREIGN KEY ("organization_id") REFERENCES "public"."organization"("id") ON DELETE cascade ON UPDATE no action;