import { and, asc, countDistinct, desc, eq, isNull } from 'drizzle-orm';
import { db } from '#lib/server/db/client.ts';
import { canonicalResources, linkShares, siteIcons } from '#lib/server/db/schema.ts';
import { siteIconJoinOn } from '#lib/server/feed/select.ts';

export interface PopularSite {
	domain: string;
	iconKey: string | null;
	/** Links from this site in the library. */
	count: number;
}

/** The sites the team links to most, for the empty command palette (izgah-ui-v6.md §7). */
export async function listPopularSites(limit = 5): Promise<PopularSite[]> {
	const links = countDistinct(canonicalResources.id);
	return db
		.select({ domain: canonicalResources.domain, iconKey: siteIcons.assetKey, count: links })
		.from(canonicalResources)
		.innerJoin(
			linkShares,
			and(
				eq(linkShares.resourceId, canonicalResources.id),
				isNull(linkShares.deletedAt),
				eq(linkShares.isFeedVisible, true)
			)
		)
		.leftJoin(siteIcons, siteIconJoinOn)
		.groupBy(canonicalResources.domain, siteIcons.assetKey)
		.orderBy(desc(links), asc(canonicalResources.domain))
		.limit(limit);
}
