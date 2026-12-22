/** Feed item shapes shared by the server loaders and the client components. */
import {
	CONTENT_TYPES,
	type ContentType,
	type ProviderMeta,
	type SourceChannel,
	type UnfurlStatus
} from '#lib/types/domain.ts';
import { t } from '#lib/i18n/index.ts';
import type { MediaKind } from '#lib/feed/media-kind.ts';

/** Content colour as OKLCH hue (degrees) and chroma (docs/designs/izgah-ui-v6.md §1). */
export interface ContentAccent {
	h: number;
	c: number;
}

/** How a link's preview is drawn, and what it needs while it loads (izgah-ui-v6.md §2). */
export interface FeedMedia {
	kind: MediaKind;
	/** Mean colour of the preview as `#rrggbb`. */
	placeholder: string | null;
	/** 16 px WebP data URI, only for large previews. */
	lqip: string | null;
	accent: ContentAccent | null;
	/** Narrower copies served with `?w=`. */
	variants: number[];
	/** The page's own alternative text for the preview, when it gives one. */
	alt: string | null;
}

export interface FeedSite {
	iconKey: string | null;
	/** Stored icon size (at most 64). */
	iconPx: number | null;
	accent: ContentAccent | null;
}

export interface FeedResource {
	id: string;
	canonicalUrl: string;
	domain: string;
	contentType: ContentType;
	contentTypeLocked: boolean;
	unfurlStatus: UnfurlStatus;
	title: string | null;
	description: string | null;
	siteName: string | null;
	providerMeta: ProviderMeta | null;
	thumbnailAssetKey: string | null;
	siteIconAssetKey: string | null;
	thumbnailWidth: number | null;
	thumbnailHeight: number | null;
	likeCount: number;
	commentCount: number;
	likedByViewer?: boolean;
	/** A visible curator pick exists for the resource (izgah-curator-picks.md §2.4). */
	isCuratorPick?: boolean;
	/** Estimated minutes of reading, capped at 15 (the stored text is cut at 20 000 characters). */
	readingMinutes: number | null;
	media: FeedMedia;
	site: FeedSite;
	/** A repository owner's avatar, when it is stored. */
	owner: FeedSite | null;
}

/** A section as a link's card shows it. */
export interface SectionRef {
	id: string;
	slug: string;
	name: string;
	/** Admin-chosen tone 1–8; null means the tone derived from the id (izgah-ui-v6.md §3.3). */
	tone: number | null;
	/** Key of the section's icon from the curated set; null shows a tone dot. */
	icon: string | null;
}

export type FeedShareAttribution =
	| {
			kind: 'original-deleted';
	  }
	| {
			kind: 'first-share';
			shareId: string;
			authorName: string;
			createdAt: string;
			sectionNames: string[];
	  };

export interface FeedShareItem {
	id: string;
	rawUrl: string;
	note: string | null;
	isFeedVisible: boolean;
	sourceChannel: SourceChannel;
	createdAt: string;
	author: {
		id: string;
		name: string;
		avatarAssetKey?: string | null;
	};
	resource: FeedResource;
	sections: SectionRef[];
	attribution: FeedShareAttribution | null;
	/** Section suggestions, present only for the author and admins (smart capture §10). */
	suggestions?: FeedShareSuggestion[];
}

export interface FeedShareSuggestion {
	sectionId: string;
	name: string;
	slug: string;
	source: 'history' | 'ai';
	status: 'pending' | 'auto_applied';
}

export interface ShareCardFormError {
	formType: 'updateShare' | 'deleteShare';
	shareId: string;
	errorMessage: string;
	fieldErrors?: Record<string, string[]>;
	values?: {
		note?: string;
		sectionIds?: string[];
		contentType?: string;
		silentMode?: boolean;
	};
}

/** Localized label for a content type (falls back to "Web" for unknown values). */
export function contentTypeLabel(type: string): string {
	const known: readonly string[] = CONTENT_TYPES;
	return t(`contentType.${(known.includes(type) ? type : 'web') as ContentType}`);
}

/** Feed pages appended with "Load more", kept across Back/Forward via Kit snapshots. */
export interface FeedSnapshot {
	key: string;
	appended: FeedShareItem[];
	hasMore: boolean | null;
	nextCursor: string | null;
	scrollY: number;
}
