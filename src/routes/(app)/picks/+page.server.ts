import { handleRemovePick, handleSetPick } from '#lib/server/picks/form-actions.ts';
import { countCuratorPicks, listCuratorPicks } from '#lib/server/picks/service.ts';
import type { Actions, PageServerLoad } from './$types';

/** The curator picks archive (izgah-curator-picks.md §2.4): numbered, newest first. */
export const load: PageServerLoad = async ({ depends, url }) => {
	depends('app:picks');

	const cursor = url.searchParams.get('cursor');
	const [page, total, remaining] = await Promise.all([
		listCuratorPicks({ cursor }),
		countCuratorPicks(),
		// With a cursor, the picks older than it: the number of this page's first item.
		cursor ? countCuratorPicks({ cursor }) : Promise.resolve(null)
	]);

	return {
		picks: page.items,
		hasMore: page.hasMore,
		nextCursor: page.nextCursor,
		hasCursorApplied: cursor !== null,
		firstNumber: remaining ?? total,
		total
	};
};

export const actions: Actions = {
	setPick: (event) => handleSetPick(event, '/picks'),
	removePick: (event) => handleRemovePick(event, '/picks')
};
