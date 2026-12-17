CREATE TABLE "curator_picks" (
	"id" text PRIMARY KEY NOT NULL,
	"resource_id" text NOT NULL,
	"curator_id" text NOT NULL,
	"note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "curator_picks_note_length_chk" CHECK ("curator_picks"."note" IS NULL OR (char_length("curator_picks"."note") >= 1 AND char_length("curator_picks"."note") <= 280))
);
--> statement-breakpoint
ALTER TABLE "curator_picks" ADD CONSTRAINT "curator_picks_resource_id_canonical_resources_id_fk" FOREIGN KEY ("resource_id") REFERENCES "public"."canonical_resources"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "curator_picks" ADD CONSTRAINT "curator_picks_curator_id_users_id_fk" FOREIGN KEY ("curator_id") REFERENCES "public"."users"("id") ON DELETE restrict ON UPDATE no action;--> statement-breakpoint
CREATE UNIQUE INDEX "curator_picks_resource_uidx" ON "curator_picks" USING btree ("resource_id");--> statement-breakpoint
CREATE INDEX "curator_picks_recent_idx" ON "curator_picks" USING btree ("created_at" DESC NULLS LAST,"id" DESC NULLS LAST);--> statement-breakpoint
ALTER TABLE "audit_logs" DROP CONSTRAINT "audit_logs_action_known_check";--> statement-breakpoint
ALTER TABLE "audit_logs" ADD CONSTRAINT "audit_logs_action_known_check" CHECK ("action" IN (
	'admin.user_invited',
	'admin.user_invite_regenerated',
	'admin.password_reset_issued',
	'admin.user_role_changed',
	'admin.user_disabled',
	'admin.section_created',
	'admin.section_updated',
	'admin.section_reordered',
	'admin.section_deleted',
	'admin.section_silent_shares_resolved',
	'admin.unassigned_shares_assigned',
	'admin.unfurl_job_retried',
	'admin.unfurl_jobs_retried_all',
	'admin.ai_settings_updated',
	'admin.ai_key_updated',
	'admin.ai_key_removed',
	'admin.ai_backfill_started',
	'admin.ai_data_purged',
	'admin.ai_jobs_retried',
	'admin.user_avatar_removed',
	'admin.curator_pick_set',
	'admin.curator_pick_note_updated',
	'admin.curator_pick_removed',
	'admin.bootstrap',
	'cli.create_admin',
	'cli.reset_admin',
	'user.invite_accepted',
	'user.password_reset_completed',
	'user.password_changed',
	'user.avatar_updated',
	'user.avatar_removed',
	'api_key.created',
	'api_key.revoked'
));
