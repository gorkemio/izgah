import { and, desc, eq, inArray, isNull, ne, notInArray, sql } from 'drizzle-orm';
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

const LIMIT = 4;

export interface RelatedLinks {
	/** Newest links that share a section with this one; those in more of its sections come first. */
	sections: FeedResource[];
	/** Newest other links of the same site that are not in the list above. */
	site: FeedResource[];
}

/** Links to go on with from a link's page (docs/designs/izgah-ui-v6.md §8). */
export async function getRelatedLinks(
	resource: { id: string; domain: string },
	sectionIds: string[],
	executor: Pick<Database, 'select'> = db
): Promise<RelatedLinks> {
	const cards = (where: ReturnType<typeof and>, order: ReturnType<typeof sql>[]) =>
		executor
			.select(resourceCardColumns)
			.from(canonicalResources)
			.innerJoin(
				linkShares,
				and(eq(linkShares.resourceId, canonicalResources.id), isNull(linkShares.deletedAt))
			)
			.leftJoin(linkShareSections, eq(linkShareSections.shareId, linkShares.id))
			.leftJoin(mediaAssets, thumbnailJoinOn)
			.leftJoin(siteIcons, siteIconJoinOn)
			.leftJoin(iconAssets, iconAssetJoinOn)
			.leftJoin(ownerIcons, ownerIconJoinOn)
			.leftJoin(ownerIconAssets, ownerIconAssetJoinOn)
			.where(and(ne(canonicalResources.id, resource.id), where))
			.groupBy(
				canonicalResources.id,
				mediaAssets.assetKey,
				siteIcons.domain,
				iconAssets.assetKey,
				ownerIcons.domain,
				ownerIconAssets.assetKey
			)
			.orderBy(...order, desc(canonicalResources.id))
			.limit(LIMIT);
	const newest = desc(sql`max(${linkShares.createdAt})`);

	const inSections =
		sectionIds.length > 0
			? await cards(inArray(linkShareSections.sectionId, sectionIds), [
					desc(sql`count(DISTINCT ${linkShareSections.sectionId})`),
					newest
				])
			: [];
	const shown = inSections.map((row) => row.resourceId);
	const fromSite = await cards(
		and(
			eq(canonicalResources.domain, resource.domain),
			shown.length > 0 ? notInArray(canonicalResources.id, shown) : undefined
		),
		[newest]
	);

	// The cards show a picture, a title and the site; the rest would only weigh down the page.
	const trim = (row: (typeof inSections)[number]): FeedResource => {
		const related = toFeedResource(row);
		return {
			...related,
			description: null,
			providerMeta: null,
			media: { ...related.media, lqip: null }
		};
	};
	return { sections: inSections.map(trim), site: fromSite.map(trim) };
}
