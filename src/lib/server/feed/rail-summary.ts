import { and, asc, count, desc, eq, exists, gte, isNull, lte, sql, type SQL } from 'drizzle-orm';
import { unionAll } from 'drizzle-orm/pg-core';
import { linkMotif } from '#lib/feed/cini.ts';
import { linkTint } from '#lib/feed/tint.ts';
import { todayKey } from '#lib/format/date.ts';
import { appTimeZone } from '#lib/instance.ts';
import { db, type Database } from '#lib/server/db/client.ts';
import {
	canonicalResources,
	linkShares,
	linkShareSections,
	mediaAssets,
	resourceComments,
	resourceLikes,
	sections,
	siteIcons,
	users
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
import {
	WEEK_DAYS,
	type FeedSummary,
	type SummaryMember,
	type WeekDay
} from '#lib/types/summary.ts';

export type RailSummaryExecutor = Pick<Database, 'select'>;

const TODAY_SHARER_LIMIT = 8;
const POPULAR_LIMIT = 5;
const MEMBER_LIMIT = 5;
/** Tiles drawn for one day; the day's count still has every link. */
const DAY_TILE_LIMIT = 40;

/** The `YYYY-MM-DD` keys of the seven days that end with `today`, oldest first. */
function weekKeys(today: string): string[] {
	const [year, month, day] = today.split('-').map(Number);
	return Array.from({ length: WEEK_DAYS }, (_, index) =>
		new Date(Date.UTC(year!, month! - 1, day! - (WEEK_DAYS - 1 - index))).toISOString().slice(0, 10)
	);
}

/**
 * What the team is doing, for the home page's board (docs/designs/izgah-ui-v6.md §18.2, §18.6).
 *
 * "This week" is today and the six days before it in the instance's time zone, everywhere. Silent
 * shares are left out: they are filed without being announced. Nothing is cached (izgah-ui-v3 §5):
 * for a small team the queries take a few milliseconds and are never stale.
 */
export async function getFeedRailSummary(executor: RailSummaryExecutor = db): Promise<FeedSummary> {
	const timeZone = appTimeZone();
	const dayStart = (daysAgo: number): SQL =>
		sql`((date_trunc('day', now() AT TIME ZONE ${timeZone}) - ${daysAgo} * interval '1 day') AT TIME ZONE ${timeZone})`;
	const todayStart = dayStart(0);
	const weekStart = dayStart(WEEK_DAYS - 1);
	const announced = (since: SQL) =>
		and(
			isNull(linkShares.deletedAt),
			eq(linkShares.isFeedVisible, true),
			gte(linkShares.createdAt, since)
		);

	const day = sql<string>`to_char(${linkShares.createdAt} AT TIME ZONE ${timeZone}, 'YYYY-MM-DD')`;
	const byDay = sql`PARTITION BY date_trunc('day', ${linkShares.createdAt} AT TIME ZONE ${timeZone})`;
	const weekShares = executor
		.select({
			shareId: linkShares.id,
			resourceId: linkShares.resourceId,
			createdAt: linkShares.createdAt,
			day: day.as('day'),
			dayCount: sql<number>`count(*) OVER (${byDay})::int`.as('day_count'),
			dayRank:
				sql<number>`row_number() OVER (${byDay} ORDER BY ${linkShares.createdAt}, ${linkShares.id})::int`.as(
					'day_rank'
				)
		})
		.from(linkShares)
		.where(announced(weekStart))
		.as('week_shares');

	// One row per comment or like of the week, so both can be counted for the same resource.
	const reactions = unionAll(
		executor
			.select({ resourceId: resourceComments.resourceId, isComment: sql<boolean>`true`.as('c') })
			.from(resourceComments)
			.where(and(isNull(resourceComments.deletedAt), gte(resourceComments.createdAt, weekStart))),
		executor
			.select({ resourceId: resourceLikes.resourceId, isComment: sql<boolean>`false`.as('c') })
			.from(resourceLikes)
			.where(gte(resourceLikes.createdAt, weekStart))
	).as('reactions');
	const scores = executor
		.select({
			resourceId: reactions.resourceId,
			total: count().as('total'),
			comments: sql<number>`(count(*) FILTER (WHERE ${reactions.isComment}))::int`.as('comments')
		})
		.from(reactions)
		.groupBy(reactions.resourceId)
		.as('scores');

	const shareCount = sql<number>`count(${linkShares.id})::int`;
	const latestShare = sql`max(${linkShares.createdAt})`;
	const memberColumns = {
		id: users.id,
		name: users.name,
		avatarAssetKey: users.avatarAssetKey,
		shareCount
	};

	const [todaySharers, todayComments, week, popular, activeMembers, weekSections] =
		await Promise.all([
			executor
				.select(memberColumns)
				.from(linkShares)
				.innerJoin(users, eq(users.id, linkShares.authorId))
				.where(announced(todayStart))
				.groupBy(users.id)
				.orderBy(desc(latestShare), asc(users.name)),
			executor
				.select({ value: count() })
				.from(resourceComments)
				.where(
					and(isNull(resourceComments.deletedAt), gte(resourceComments.createdAt, todayStart))
				),
			executor
				.select({
					shareId: weekShares.shareId,
					day: weekShares.day,
					dayCount: weekShares.dayCount,
					...resourceCardColumns
				})
				.from(weekShares)
				.innerJoin(canonicalResources, eq(canonicalResources.id, weekShares.resourceId))
				.leftJoin(mediaAssets, thumbnailJoinOn)
				.leftJoin(siteIcons, siteIconJoinOn)
				.leftJoin(iconAssets, iconAssetJoinOn)
				.leftJoin(ownerIcons, ownerIconJoinOn)
				.leftJoin(ownerIconAssets, ownerIconAssetJoinOn)
				.where(lte(weekShares.dayRank, DAY_TILE_LIMIT))
				.orderBy(asc(weekShares.createdAt), asc(weekShares.shareId)),
			executor
				.select({
					weekScore: scores.total,
					weekComments: scores.comments,
					...resourceCardColumns
				})
				.from(scores)
				.innerJoin(canonicalResources, eq(canonicalResources.id, scores.resourceId))
				.leftJoin(mediaAssets, thumbnailJoinOn)
				.leftJoin(siteIcons, siteIconJoinOn)
				.leftJoin(iconAssets, iconAssetJoinOn)
				.leftJoin(ownerIcons, ownerIconJoinOn)
				.leftJoin(ownerIconAssets, ownerIconAssetJoinOn)
				.where(
					exists(
						executor
							.select({ one: sql`1` })
							.from(linkShares)
							.where(
								and(
									eq(linkShares.resourceId, canonicalResources.id),
									isNull(linkShares.deletedAt),
									eq(linkShares.isFeedVisible, true)
								)
							)
					)
				)
				.orderBy(
					desc(scores.total),
					desc(scores.comments),
					desc(canonicalResources.likeCount),
					desc(canonicalResources.createdAt)
				)
				.limit(POPULAR_LIMIT),
			executor
				.select(memberColumns)
				.from(linkShares)
				.innerJoin(users, eq(users.id, linkShares.authorId))
				.where(and(announced(weekStart), eq(users.isActive, true)))
				.groupBy(users.id)
				.orderBy(desc(shareCount), asc(users.name))
				.limit(MEMBER_LIMIT),
			executor
				.select({
					id: sections.id,
					slug: sections.slug,
					name: sections.name,
					tone: sections.tone,
					icon: sections.icon,
					shareCount
				})
				.from(linkShareSections)
				.innerJoin(linkShares, eq(linkShares.id, linkShareSections.shareId))
				.innerJoin(sections, eq(sections.id, linkShareSections.sectionId))
				.where(announced(weekStart))
				.groupBy(sections.id)
				.orderBy(desc(shareCount), asc(sections.sortOrder), asc(sections.name))
		]);

	const days = new Map<string, WeekDay>(
		weekKeys(todayKey()).map((key) => [key, { key, count: 0, links: [] }])
	);
	for (const row of week) {
		const entry = days.get(row.day);
		// Midnight may pass between the query and here; the next load has the new day.
		if (!entry) continue;
		const resource = toFeedResource(row);
		entry.count = row.dayCount;
		entry.links.push({
			id: row.shareId,
			motif: linkMotif(resource),
			tint: linkTint(resource)
		});
	}

	return {
		todayShares: todaySharers.reduce((total, member) => total + member.shareCount, 0),
		todayComments: todayComments[0]?.value ?? 0,
		todaySharers: todaySharers.slice(0, TODAY_SHARER_LIMIT) satisfies SummaryMember[],
		week: [...days.values()],
		popular: popular.map(({ weekScore, weekComments, ...row }) => {
			const resource = toFeedResource(row);
			return {
				weekLikes: weekScore - weekComments,
				weekComments,
				// The list shows a small cover and a title; the rest would only weigh down the page.
				resource: {
					...resource,
					description: null,
					providerMeta: null,
					media: { ...resource.media, lqip: null }
				}
			};
		}),
		activeMembers,
		sections: weekSections
	};
}
