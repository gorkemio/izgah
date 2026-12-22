import { asc, eq, isNull, lte, sql } from 'drizzle-orm';
import { db, type Database } from '#lib/server/db/client.ts';
import {
	canonicalResources,
	linkShares,
	linkShareSections,
	mediaAssets,
	siteIcons
} from '#lib/server/db/schema.ts';
import {
	iconAssetJoinOn,
	iconAssets,
	ownerIconAssetJoinOn,
	ownerIconAssets,
	ownerIconJoinOn,
	ownerIcons,
	resourceCardColumns,
	siteIconJoinOn,
	thumbnailJoinOn,
	toFeedResource
} from '#lib/server/feed/select.ts';
import type { FeedResource } from '#lib/types/feed.ts';

/** Covers in one section's mosaic. */
const COVER_LIMIT = 4;

/**
 * The newest links of every section, for the mosaics on `/sections` (izgah-ui-v6.md §8). A link that
 * was shared to a section twice counts once, at its newest share. Silent shares are included, as the
 * section page lists them. Sections without links are absent.
 */
export async function listSectionCovers(
	executor: Pick<Database, 'select'> = db
): Promise<Map<string, FeedResource[]>> {
	const newest = executor
		.select({
			sectionId: linkShareSections.sectionId,
			resourceId: linkShares.resourceId,
			rank: sql<number>`row_number() OVER (
				PARTITION BY ${linkShareSections.sectionId}
				ORDER BY max(${linkShares.createdAt}) DESC, ${linkShares.resourceId}
			)::int`.as('rank')
		})
		.from(linkShareSections)
		.innerJoin(linkShares, eq(linkShares.id, linkShareSections.shareId))
		.where(isNull(linkShares.deletedAt))
		.groupBy(linkShareSections.sectionId, linkShares.resourceId)
		.as('newest');

	const rows = await executor
		.select({ sectionId: newest.sectionId, ...resourceCardColumns })
		.from(newest)
		.innerJoin(canonicalResources, eq(canonicalResources.id, newest.resourceId))
		.leftJoin(mediaAssets, thumbnailJoinOn)
		.leftJoin(siteIcons, siteIconJoinOn)
		.leftJoin(iconAssets, iconAssetJoinOn)
		.leftJoin(ownerIcons, ownerIconJoinOn)
		.leftJoin(ownerIconAssets, ownerIconAssetJoinOn)
		.where(lte(newest.rank, COVER_LIMIT))
		.orderBy(asc(newest.sectionId), asc(newest.rank));

	const covers = new Map<string, FeedResource[]>();
	for (const { sectionId, ...row } of rows) {
		const resource = toFeedResource(row);
		// Only the picture is shown; the text would weigh down the page.
		const cover: FeedResource = {
			...resource,
			description: null,
			providerMeta: null,
			media: { ...resource.media, lqip: null }
		};
		const list = covers.get(sectionId);
		if (list) list.push(cover);
		else covers.set(sectionId, [cover]);
	}
	return covers;
}
