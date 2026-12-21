ALTER TABLE "media_assets" ADD COLUMN "placeholder" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "accent_hue" smallint;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "accent_chroma" smallint;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "lqip" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD COLUMN "variant_widths" smallint[] DEFAULT '{}'::smallint[] NOT NULL;--> statement-breakpoint
ALTER TABLE "sections" ADD COLUMN "tone" smallint;--> statement-breakpoint
ALTER TABLE "sections" ADD COLUMN "icon" text;--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_placeholder_hex_chk" CHECK ("media_assets"."placeholder" IS NULL OR "media_assets"."placeholder" ~ '^#[0-9a-f]{6}$');--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_accent_chk" CHECK (("media_assets"."accent_hue" IS NULL AND "media_assets"."accent_chroma" IS NULL) OR ("media_assets"."accent_hue" BETWEEN 0 AND 359 AND "media_assets"."accent_chroma" BETWEEN 30 AND 140));--> statement-breakpoint
ALTER TABLE "media_assets" ADD CONSTRAINT "media_assets_lqip_chk" CHECK ("media_assets"."lqip" IS NULL OR (starts_with("media_assets"."lqip", 'data:image/webp') AND char_length("media_assets"."lqip") <= 2048));--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_tone_chk" CHECK ("sections"."tone" IS NULL OR "sections"."tone" BETWEEN 1 AND 8);--> statement-breakpoint
ALTER TABLE "sections" ADD CONSTRAINT "sections_icon_chk" CHECK ("sections"."icon" IS NULL OR "sections"."icon" ~ '^[a-z0-9-]{1,32}$');