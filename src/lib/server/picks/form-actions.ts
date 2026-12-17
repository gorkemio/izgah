import { fail, redirect, type RequestEvent } from '@sveltejs/kit';
import { t } from '#lib/i18n/index.ts';
import { sanitizeInternalPath } from '#lib/server/http/safe-path.ts';
import { PickServiceError, removeCuratorPick, setCuratorPick } from '#lib/server/picks/service.ts';

/**
 * Form-action bodies shared by `/resources/[id]` and `/picks` (izgah-curator-picks.md §2.3). They
 * answer `use:enhance` with a result object and a plain form post with a 303 to `returnTo`, like
 * the feed actions.
 */

function wantsJsonResponse(request: Request): boolean {
	const accept = request.headers.get('accept') ?? '';
	return accept.includes('application/json') || request.headers.has('x-sveltekit-action');
}

function readReturnTo(formData: FormData, fallback: string): string {
	return sanitizeInternalPath(formData.get('returnTo'), {
		fallback,
		stripParams: ['compose', 'pick'],
		keepHash: false
	});
}

export async function handleSetPick(event: RequestEvent, fallbackReturnTo: string) {
	const { request, locals } = event;
	if (!locals.user) {
		return fail(401, { formType: 'setPick' as const, errorMessage: t('auth.signInForActionAlt') });
	}

	const formData = await request.formData();
	const resourceId = String(formData.get('resourceId') ?? '').trim();
	const note = String(formData.get('note') ?? '');
	const returnTo = readReturnTo(formData, fallbackReturnTo);

	if (!resourceId) {
		return fail(422, {
			formType: 'setPick' as const,
			errorMessage: t('resource.idMissing'),
			values: { note }
		});
	}

	try {
		const result = await setCuratorPick({
			actor: { id: locals.user.id, role: locals.user.role },
			resourceId,
			note,
			requestId: locals.requestId
		});
		if (!wantsJsonResponse(request)) {
			redirect(303, returnTo);
		}
		return { success: true, formType: 'setPick' as const, resourceId, created: result.created };
	} catch (error) {
		if (error instanceof PickServiceError) {
			return fail(error.status, {
				formType: 'setPick' as const,
				resourceId,
				errorMessage: error.message,
				fieldErrors: error.details ?? {},
				values: { note }
			});
		}
		throw error;
	}
}

export async function handleRemovePick(event: RequestEvent, fallbackReturnTo: string) {
	const { request, locals } = event;
	if (!locals.user) {
		return fail(401, {
			formType: 'removePick' as const,
			errorMessage: t('auth.signInForActionAlt')
		});
	}

	const formData = await request.formData();
	const resourceId = String(formData.get('resourceId') ?? '').trim();
	const returnTo = readReturnTo(formData, fallbackReturnTo);

	if (!resourceId) {
		return fail(422, { formType: 'removePick' as const, errorMessage: t('resource.idMissing') });
	}

	try {
		await removeCuratorPick({
			actor: { id: locals.user.id, role: locals.user.role },
			resourceId,
			requestId: locals.requestId
		});
		if (!wantsJsonResponse(request)) {
			redirect(303, returnTo);
		}
		return { success: true, formType: 'removePick' as const, resourceId };
	} catch (error) {
		if (error instanceof PickServiceError) {
			return fail(error.status, {
				formType: 'removePick' as const,
				resourceId,
				errorMessage: error.message
			});
		}
		throw error;
	}
}
