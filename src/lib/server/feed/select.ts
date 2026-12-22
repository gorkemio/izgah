/**
 * The resource columns every link card needs (feed, search, resource page, picks), with the v6 media
 * fields (docs/designs/izgah-ui-v6.md §2, §9). Callers spread {@link resourceCardColumns} into their
 * select, add the five left joins below and map rows with {@link toFeedResource}.
 */
import { and, eq, sql } from 'drizzle-orm';
import { alias } from 'drizzle-orm/pg-core';
import { canonicalResources, mediaAssets, siteIcons } from '#lib/server/db/schema.ts';
import { mediaKind } from '#lib/feed/media-kind.ts';
import type { ContentType, ProviderMeta, UnfurlStatus } from '#lib/types/domain.ts';
import type { ContentAccent, FeedResource } from '#lib/types/feed.ts';

/** The site icon's own media row (its stored size and colour). */
export const iconAssets = alias(mediaAssets, 'icon_assets');

export const thumbnailJoinOn = eq(canonicalResources.thumbnailAssetKey, mediaAssets.assetKey);
export const siteIconJoinOn = eq(siteIcons.domain, canonicalResources.domain);
export const iconAssetJoinOn = eq(iconAssets.assetKey, siteIcons.assetKey);

/** The avatar of a repository's owner, stored as `<host>/<owner>` (izgah-ui-v6.md §18.6). */
export const ownerIcons = alias(siteIcons, 'owner_icons');
export const ownerIconAssets = alias(mediaAssets, 'owner_icon_assets');
export const ownerIconJoinOn = and(
	eq(canonicalResources.contentType, 'repo'),
	eq(
		ownerIcons.domain,
		sql`${canonicalResources.domain} || '/' || lower(split_part(${canonicalResources.canonicalUrl}, '/', 4))`
	)
);
export const ownerIconAssetJoinOn = eq(ownerIconAssets.assetKey, ownerIcons.assetKey);

/** Characters of readable text per minute: about 200 words of 6 characters with the space. */
const CHARS_PER_MINUTE = 1200;
/** Page text is kept up to 20 000 characters, so longer reads all show as this many minutes. */
export const MAX_READING_MINUTES = 15;

export const resourceCardColumns = {
	resourceId: canonicalResources.id,
	canonicalUrl: canonicalResources.canonicalUrl,
	domain: canonicalResources.domain,
	contentType: canonicalResources.contentType,
	contentTypeLocked: canonicalResources.contentTypeLocked,
	unfurlStatus: canonicalResources.unfurlStatus,
	title: canonicalResources.title,
	description: canonicalResources.description,
	siteName: canonicalResources.siteName,
	providerMeta: canonicalResources.providerMeta,
	likeCount: canonicalResources.likeCount,
	commentCount: canonicalResources.commentCount,
	contentChars: sql<number | null>`char_length(${canonicalResources.contentText})`.mapWith(
		(value) => (value === null ? null : Number(value))
	),
	thumbnailAssetKey: canonicalResources.thumbnailAssetKey,
	thumbnailWidth: mediaAssets.width,
	thumbnailHeight: mediaAssets.height,
	thumbnailPlaceholder: mediaAssets.placeholder,
	thumbnailAccentHue: mediaAssets.accentHue,
	thumbnailAccentChroma: mediaAssets.accentChroma,
	thumbnailLqip: mediaAssets.lqip,
	thumbnailVariants: mediaAssets.variantWidths,
	siteIconAssetKey: siteIcons.assetKey,
	siteIconWidth: iconAssets.width,
	siteIconAccentHue: iconAssets.accentHue,
	siteIconAccentChroma: iconAssets.accentChroma,
	ownerIconAssetKey: ownerIcons.assetKey,
	ownerIconWidth: ownerIconAssets.width,
	ownerIconAccentHue: ownerIconAssets.accentHue,
	ownerIconAccentChroma: ownerIconAssets.accentChroma
};

export interface ResourceCardRow {
	resourceId: string;
	canonicalUrl: string;
	domain: string;
	contentType: ContentType;
	contentTypeLocked: boolean;
	unfurlStatus: UnfurlStatus;
	title: string | null;
	description: string | null;
	siteName: string | null;
	providerMeta: ProviderMeta | null;
	likeCount: number;
	commentCount: number;
	contentChars: number | null;
	thumbnailAssetKey: string | null;
	thumbnailWidth: number | null;
	thumbnailHeight: number | null;
	thumbnailPlaceholder: string | null;
	thumbnailAccentHue: number | null;
	thumbnailAccentChroma: number | null;
	thumbnailLqip: string | null;
	thumbnailVariants: number[] | null;
	siteIconAssetKey: string | null;
	siteIconWidth: number | null;
	siteIconAccentHue: number | null;
	siteIconAccentChroma: number | null;
	ownerIconAssetKey: string | null;
	ownerIconWidth: number | null;
	ownerIconAccentHue: number | null;
	ownerIconAccentChroma: number | null;
}

function accent(hue: number | null, chroma: number | null): ContentAccent | null {
	return hue === null || chroma === null ? null : { h: hue, c: chroma / 1000 };
}

/** Estimated reading time; null when the page kept too little text to be worth a label. */
export function readingMinutes(contentChars: number | null): number | null {
	if (contentChars === null || contentChars < CHARS_PER_MINUTE / 2) return null;
	return Math.min(MAX_READING_MINUTES, Math.max(1, Math.round(contentChars / CHARS_PER_MINUTE)));
}

export function toFeedResource(row: ResourceCardRow): FeedResource {
	// A preview whose file row is gone (or not joined) counts as no image.
	const hasImage = row.thumbnailAssetKey !== null && row.thumbnailWidth !== null;
	return {
		id: row.resourceId,
		canonicalUrl: row.canonicalUrl,
		domain: row.domain,
		contentType: row.contentType,
		contentTypeLocked: row.contentTypeLocked,
		unfurlStatus: row.unfurlStatus,
		title: row.title,
		description: row.description,
		siteName: row.siteName,
		providerMeta: row.providerMeta,
		thumbnailAssetKey: row.thumbnailAssetKey,
		siteIconAssetKey: row.siteIconAssetKey,
		thumbnailWidth: row.thumbnailWidth,
		thumbnailHeight: row.thumbnailHeight,
		likeCount: row.likeCount,
		commentCount: row.commentCount,
		readingMinutes: readingMinutes(row.contentChars),
		media: {
			kind: mediaKind({
				contentType: row.contentType,
				imageWidth: hasImage ? row.thumbnailWidth : null,
				imageHeight: hasImage ? row.thumbnailHeight : null,
				iconPx: row.siteIconAssetKey ? row.siteIconWidth : null
			}),
			placeholder: hasImage ? row.thumbnailPlaceholder : null,
			lqip: hasImage ? row.thumbnailLqip : null,
			accent: hasImage ? accent(row.thumbnailAccentHue, row.thumbnailAccentChroma) : null,
			variants: hasImage ? (row.thumbnailVariants ?? []) : [],
			alt: hasImage ? (row.providerMeta?.imageAlt ?? null) : null
		},
		site: {
			iconKey: row.siteIconAssetKey,
			iconPx: row.siteIconAssetKey ? row.siteIconWidth : null,
			accent: row.siteIconAssetKey ? accent(row.siteIconAccentHue, row.siteIconAccentChroma) : null
		},
		owner: row.ownerIconAssetKey
			? {
					iconKey: row.ownerIconAssetKey,
					iconPx: row.ownerIconWidth,
					accent: accent(row.ownerIconAccentHue, row.ownerIconAccentChroma)
				}
			: null
	};
}
