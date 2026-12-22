import { countSharesBySection, listSectionActivity } from '#lib/server/sections/service.ts';
import { listSectionCovers } from '#lib/server/sections/covers.ts';
import type { PageServerLoad } from './$types';

// The section list comes from the (app) layout loader (izgah-ui-v2 Karar 6); the counts, the
// newest pictures and the recent contributors are queried here (izgah-ui-v6.md §8).
export const load: PageServerLoad = async ({ parent }) => {
	const [{ sections, user }, counts, activity, covers] = await Promise.all([
		parent(),
		countSharesBySection(),
		listSectionActivity(5),
		listSectionCovers()
	]);
	return {
		sections: sections.map((section) => ({
			...section,
			shareCount: counts.get(section.id) ?? 0,
			covers: covers.get(section.id) ?? [],
			contributors: activity.get(section.id)?.contributors ?? [],
			lastSharedAt: activity.get(section.id)?.lastSharedAt ?? null
		})),
		user
	};
};
