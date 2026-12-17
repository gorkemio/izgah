/** Curator pick shapes shared by the server loaders and the components (izgah-curator-picks.md). */
import type { ContentType } from '#lib/types/domain.ts';

export const MAX_CURATOR_NOTE_LENGTH = 280;

/** Newest picks shown in the strip above the main feed. */
export const PICK_STRIP_SIZE = 3;

export interface CuratorPickSummary {
	id: string;
	note: string | null;
	createdAt: string;
	curator: {
		id: string;
		name: string;
		avatarAssetKey: string | null;
	};
}

export interface CuratorPickItem extends CuratorPickSummary {
	resource: {
		id: string;
		canonicalUrl: string;
		domain: string;
		contentType: ContentType;
		title: string | null;
		description: string | null;
		siteName: string | null;
		thumbnailAssetKey: string | null;
		thumbnailWidth: number | null;
		thumbnailHeight: number | null;
		siteIconAssetKey: string | null;
		likeCount: number;
		commentCount: number;
	};
	/** Author of the oldest active share of the resource; null only if the row raced a delete. */
	sharedBy: string | null;
}

export interface CuratorPickPage {
	items: CuratorPickItem[];
	hasMore: boolean;
	nextCursor: string | null;
}

/** What the main feed needs for its strip: the newest picks and the archive size. */
export interface CuratorPickStrip {
	items: CuratorPickItem[];
	total: number;
}

/** Display title of a picked resource, with the same fallbacks as the feed's link card. */
export function pickTitle(resource: CuratorPickItem['resource']): string {
	return resource.title || resource.siteName || resource.domain;
}
