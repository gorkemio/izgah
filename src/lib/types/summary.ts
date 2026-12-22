/** What the home page's board shows about the week (docs/designs/izgah-ui-v6.md §18.2). */
import type { FeedResource } from '#lib/types/feed.ts';

export const WEEK_DAYS = 7;

export interface SummaryMember {
	id: string;
	name: string;
	avatarAssetKey: string | null;
	shareCount: number;
}

/** One link as a tile of its day. */
export interface WeekLink {
	/** The share's id. */
	id: string;
	/** Decides the tile's motif. */
	domain: string;
	/** Value for `--tint`; null is neutral. */
	tint: string | null;
}

export interface WeekDay {
	/** `YYYY-MM-DD` in the instance's time zone. */
	key: string;
	count: number;
	/** Oldest first; a very busy day lists only its first links. */
	links: WeekLink[];
}

export interface PopularLink {
	resource: FeedResource;
	weekLikes: number;
	weekComments: number;
}

export interface SectionWeek {
	id: string;
	slug: string;
	name: string;
	tone: number | null;
	icon: string | null;
	shareCount: number;
}

export interface FeedSummary {
	todayShares: number;
	todayComments: number;
	/** Who shared today, latest first. */
	todaySharers: SummaryMember[];
	/** Seven days, oldest first; the last one is today. */
	week: WeekDay[];
	popular: PopularLink[];
	activeMembers: SummaryMember[];
	/** Sections with links this week, busiest first. */
	sections: SectionWeek[];
}
