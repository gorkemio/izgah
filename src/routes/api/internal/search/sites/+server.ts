import { json } from '@sveltejs/kit';
import { t } from '#lib/i18n/index.ts';
import { isSameOriginRequest } from '#lib/server/http/same-origin.ts';
import { listPopularSites } from '#lib/server/search/popular-sites.ts';
import type { RequestHandler } from './$types';

const headers = { 'Cache-Control': 'private, no-store' };

/** The sites the empty command palette offers (docs/designs/izgah-ui-v6.md §7). */
export const GET: RequestHandler = async ({ locals, request, url }) => {
	const refuse = (status: number, code: string, message: string) =>
		json({ error: { code, message, requestId: locals.requestId } }, { status, headers });

	if (!isSameOriginRequest({ request, url })) {
		return refuse(403, 'FORBIDDEN', t('api.crossOrigin'));
	}
	if (!locals.user || locals.authChannel !== 'cookie') {
		return refuse(401, 'UNAUTHORIZED', t('auth.signInForActionAlt'));
	}
	return json({ sites: await listPopularSites() }, { headers });
};
