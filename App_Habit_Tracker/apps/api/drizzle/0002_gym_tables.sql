CREATE TABLE "body_metrics" (
	"user_id" text NOT NULL,
	"id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_seq" bigint NOT NULL,
	"metric_type_id" uuid NOT NULL,
	"local_date" date NOT NULL,
	"value" double precision NOT NULL,
	CONSTRAINT "body_metrics_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "exercises" (
	"user_id" text NOT NULL,
	"id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_seq" bigint NOT NULL,
	"name" text NOT NULL,
	"muscle_group" text NOT NULL,
	"equipment" text NOT NULL,
	"notes" text,
	"archived_at" timestamp with time zone,
	CONSTRAINT "exercises_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "metric_types" (
	"user_id" text NOT NULL,
	"id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_seq" bigint NOT NULL,
	"key" text NOT NULL,
	"name" text NOT NULL,
	"unit" text NOT NULL,
	"sort_order" integer NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "metric_types_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "routine_exercises" (
	"user_id" text NOT NULL,
	"id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_seq" bigint NOT NULL,
	"routine_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"target_sets" smallint NOT NULL,
	"target_reps_min" smallint NOT NULL,
	"target_reps_max" smallint NOT NULL,
	"rest_seconds" smallint NOT NULL,
	CONSTRAINT "routine_exercises_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "routines" (
	"user_id" text NOT NULL,
	"id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_seq" bigint NOT NULL,
	"name" text NOT NULL,
	"notes" text,
	"sort_order" integer NOT NULL,
	"archived_at" timestamp with time zone,
	CONSTRAINT "routines_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "session_exercises" (
	"user_id" text NOT NULL,
	"id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_seq" bigint NOT NULL,
	"session_id" uuid NOT NULL,
	"exercise_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"notes" text,
	CONSTRAINT "session_exercises_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "workout_sessions" (
	"user_id" text NOT NULL,
	"id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_seq" bigint NOT NULL,
	"routine_id" uuid,
	"local_date" date NOT NULL,
	"started_at" timestamp with time zone NOT NULL,
	"ended_at" timestamp with time zone,
	"notes" text,
	CONSTRAINT "workout_sessions_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE TABLE "workout_sets" (
	"user_id" text NOT NULL,
	"id" uuid NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"updated_at" timestamp with time zone NOT NULL,
	"deleted_at" timestamp with time zone,
	"server_seq" bigint NOT NULL,
	"session_exercise_id" uuid NOT NULL,
	"position" integer NOT NULL,
	"reps" smallint NOT NULL,
	"weight_kg" double precision NOT NULL,
	"rpe" double precision,
	"is_warmup" boolean NOT NULL,
	"completed_at" timestamp with time zone,
	CONSTRAINT "workout_sets_user_id_id_pk" PRIMARY KEY("user_id","id")
);
--> statement-breakpoint
CREATE INDEX "body_metrics_user_id_server_seq_idx" ON "body_metrics" USING btree ("user_id","server_seq");--> statement-breakpoint
CREATE INDEX "exercises_user_id_server_seq_idx" ON "exercises" USING btree ("user_id","server_seq");--> statement-breakpoint
CREATE INDEX "metric_types_user_id_server_seq_idx" ON "metric_types" USING btree ("user_id","server_seq");--> statement-breakpoint
CREATE INDEX "routine_exercises_user_id_server_seq_idx" ON "routine_exercises" USING btree ("user_id","server_seq");--> statement-breakpoint
CREATE INDEX "routines_user_id_server_seq_idx" ON "routines" USING btree ("user_id","server_seq");--> statement-breakpoint
CREATE INDEX "session_exercises_user_id_server_seq_idx" ON "session_exercises" USING btree ("user_id","server_seq");--> statement-breakpoint
CREATE INDEX "workout_sessions_user_id_server_seq_idx" ON "workout_sessions" USING btree ("user_id","server_seq");--> statement-breakpoint
CREATE INDEX "workout_sets_user_id_server_seq_idx" ON "workout_sets" USING btree ("user_id","server_seq");