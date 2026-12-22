import { error, type Actions } from '@sveltejs/kit';
import { eq } from 'drizzle-orm';
import { db } from '#lib/server/db/client.ts';
import { sections } from '#lib/server/db/schema.ts';
import { countSharesBySection, listSectionActivity } from '#lib/server/sections/service.ts';
import { _feedShareActions, _loadFeedPage } from '../../+page.server';
import type { PageServerLoad } from './$types';
import { t } from '#lib/i18n/index.ts';

export const load: PageServerLoad = async ({ depends, locals, params, url }) => {
	const [section] = await db
		.select({
			id: sections.id,
			slug: sections.slug,
			name: sections.name,
			description: sections.description,
			tone: sections.tone,
			icon: sections.icon
		})
		.from(sections)
		.where(eq(sections.slug, params.slug))
		.limit(1);

	if (!section) {
		error(404, t('section.notFound'));
	}

	const [feed, counts, activity] = await Promise.all([
		_loadFeedPage({
			depends,
			url,
			sectionId: section.id,
			viewerUserId: locals.user?.id,
			viewerRole: locals.user?.role
		}),
		countSharesBySection(),
		listSectionActivity(5)
	]);

	return {
		section,
		shareCount: counts.get(section.id) ?? 0,
		contributors: activity.get(section.id)?.contributors ?? [],
		...feed
	};
};

export const actions: Actions = _feedShareActions;
