import type { ContentType } from '#lib/types/domain.ts';

/**
 * How a link's media is shown (docs/designs/izgah-ui-v6.md §2.1). Stored previews are never
 * upscaled, so their size is the original size up to 1200×630.
 */
export type MediaKind = 'repo' | 'video' | 'cover' | 'thumb' | 'tile-icon' | 'tile-monogram';

export interface MediaKindInput {
	contentType: ContentType;
	imageWidth: number | null;
	imageHeight: number | null;
	/** Stored size of the site icon (its longer side), when the domain has one. */
	iconPx: number | null;
}

/** Images narrower than this are treated as icons, not previews (Apple's link preview rule). */
export const MIN_IMAGE_PX = 150;
export const MIN_VIDEO_PX = 320;
export const MIN_COVER_PX = 600;
export const COVER_RATIO = { min: 1.5, max: 2.1 } as const;
export const MIN_TILE_ICON_PX = 32;

export function mediaKind(input: MediaKindInput): MediaKind {
	if (input.contentType === 'repo') return 'repo';

	const width = input.imageWidth ?? 0;
	const height = input.imageHeight ?? 0;
	const hasImage = width >= MIN_IMAGE_PX && height > 0;

	if (hasImage) {
		const ratio = width / height;
		if (input.contentType === 'video' && width >= MIN_VIDEO_PX) return 'video';
		if (width >= MIN_COVER_PX && ratio >= COVER_RATIO.min && ratio <= COVER_RATIO.max) {
			return 'cover';
		}
		return 'thumb';
	}

	return (input.iconPx ?? 0) >= MIN_TILE_ICON_PX ? 'tile-icon' : 'tile-monogram';
}
