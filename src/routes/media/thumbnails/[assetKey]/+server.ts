import fs from 'node:fs/promises';
import { and, eq, isNull } from 'drizzle-orm';
import { db } from '#lib/server/db/client.ts';
import { mediaAssets } from '#lib/server/db/schema.ts';
import {
	ASSET_KEY_REGEX,
	InvalidAssetKeyError,
	MEDIA_VARIANT_WIDTHS,
	resolveMediaAssetPath,
	resolveMediaVariantPath,
	type MediaVariantWidth
} from '#lib/server/media/storage.ts';
import type { RequestHandler } from './$types';
import { t } from '#lib/i18n/index.ts';

function mediaJsonError(
	status: number,
	code: string,
	message: string,
	requestId: string
): Response {
	return new Response(
		JSON.stringify({
			error: {
				code,
				message,
				requestId
			}
		}),
		{
			status,
			headers: {
				'Content-Type': 'application/json; charset=utf-8',
				'Cache-Control': 'no-store',
				'X-Request-Id': requestId
			}
		}
	);
}

function parseWidth(raw: string | null): MediaVariantWidth | null | undefined {
	if (raw === null) return null;
	const width = Number(raw);
	return MEDIA_VARIANT_WIDTHS.find((allowed) => allowed === width);
}

export const GET: RequestHandler = async ({ locals, params, request, url }) => {
	const requestId = locals.requestId || 'req_unknown';
	if (!locals.user) {
		return mediaJsonError(401, 'UNAUTHORIZED', t('auth.unauthorized'), requestId);
	}

	const assetKey = params.assetKey;
	if (!assetKey || !ASSET_KEY_REGEX.test(assetKey)) {
		return mediaJsonError(400, 'BAD_REQUEST', t('media.keyFormat'), requestId);
	}

	// Narrower copies (docs/designs/izgah-ui-v6.md §2.4): only the listed widths are accepted.
	const requestedWidth = parseWidth(url.searchParams.get('w'));
	if (requestedWidth === undefined) {
		return mediaJsonError(400, 'BAD_REQUEST', t('media.widthInvalid'), requestId);
	}

	const [assetRow] = await db
		.select({
			assetKey: mediaAssets.assetKey,
			mimeType: mediaAssets.mimeType,
			variantWidths: mediaAssets.variantWidths
		})
		.from(mediaAssets)
		// An orphaned asset belongs only to deleted shares; hide it like the shares themselves.
		.where(and(eq(mediaAssets.assetKey, assetKey), isNull(mediaAssets.orphanedAt)))
		.limit(1);

	if (!assetRow) {
		return mediaJsonError(404, 'NOT_FOUND', t('media.notFound'), requestId);
	}

	// An image narrower than the requested width has no copy: the original is already smaller.
	const width =
		requestedWidth !== null && assetRow.variantWidths.includes(requestedWidth)
			? requestedWidth
			: null;
	// Files are content-addressed, so the key (and width) is a strong validator.
	const etag = `"${assetKey}${width ? `-w${width}` : ''}"`;
	const cacheHeaders = {
		'Cache-Control': 'private, max-age=86400, immutable',
		ETag: etag
	};
	const ifNoneMatch = request.headers.get('if-none-match');
	if (
		ifNoneMatch &&
		ifNoneMatch.split(',').some((tag) => tag.trim().replace(/^W\//, '') === etag)
	) {
		return new Response(null, { status: 304, headers: cacheHeaders });
	}

	let filePath: string;
	try {
		filePath = width ? resolveMediaVariantPath(assetKey, width) : resolveMediaAssetPath(assetKey);
	} catch (error) {
		if (error instanceof InvalidAssetKeyError) {
			return mediaJsonError(400, 'BAD_REQUEST', t('media.keyInvalid'), requestId);
		}
		throw error;
	}

	let bytes: Buffer;
	try {
		bytes = await fs.readFile(filePath);
	} catch (error) {
		const errno = error as NodeJS.ErrnoException;
		if (errno?.code === 'ENOENT') {
			return mediaJsonError(404, 'NOT_FOUND', t('media.fileNotFound'), requestId);
		}
		throw error;
	}

	return new Response(new Uint8Array(bytes), {
		status: 200,
		headers: {
			'Content-Type': assetRow.mimeType,
			'Content-Length': String(bytes.byteLength),
			...cacheHeaders,
			'X-Content-Type-Options': 'nosniff',
			'Content-Security-Policy': "default-src 'none'"
		}
	});
};
