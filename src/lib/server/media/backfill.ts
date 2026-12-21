/**
 * Fills the v6 colour columns of images stored before migration 0005 (docs/designs/izgah-ui-v6.md
 * §9). It works only from files on disk, never the network; rows that already have a placeholder are
 * skipped, so it can stop and start again at any point.
 */
import fs from 'node:fs/promises';
import { and, asc, eq, gt, isNull, sql } from 'drizzle-orm';
import { db } from '#lib/server/db/client.ts';
import { canonicalResources, mediaAssets } from '#lib/server/db/schema.ts';
import { logger } from '#lib/server/logger.ts';
import {
	deriveMediaData,
	lockMediaAssetKeyInTx,
	resolveMediaAssetPath,
	resolveMediaVariantPath,
	THUMBNAIL_SHAPE,
	writeFileAtomically
} from '#lib/server/media/storage.ts';

export interface MediaBackfillResult {
	updated: number;
	missing: number;
	failed: number;
}

export async function backfillMediaColours(
	options: { batchSize?: number; storageDir?: string; onProgress?: (done: number) => void } = {}
): Promise<MediaBackfillResult> {
	const batchSize = options.batchSize ?? 50;
	const result: MediaBackfillResult = { updated: 0, missing: 0, failed: 0 };
	let after = '';

	for (;;) {
		const rows = await db
			.select({
				assetKey: mediaAssets.assetKey,
				width: mediaAssets.width,
				// Only link previews get narrower copies and a blurred placeholder; icons and avatars do not.
				isPreview: sql<boolean>`EXISTS (SELECT 1 FROM ${canonicalResources} WHERE ${canonicalResources.thumbnailAssetKey} = ${mediaAssets.assetKey})`
			})
			.from(mediaAssets)
			.where(and(isNull(mediaAssets.placeholder), gt(mediaAssets.assetKey, after)))
			.orderBy(asc(mediaAssets.assetKey))
			.limit(batchSize);
		if (rows.length === 0) break;

		for (const row of rows) {
			after = row.assetKey;
			let webp: Buffer;
			try {
				webp = await fs.readFile(resolveMediaAssetPath(row.assetKey, options.storageDir));
			} catch {
				result.missing++;
				continue;
			}
			try {
				const derived = await deriveMediaData(webp, row.width, {
					quality: THUMBNAIL_SHAPE.quality,
					derivatives: row.isPreview
				});
				await db.transaction(async (tx) => {
					await lockMediaAssetKeyInTx(tx, row.assetKey);
					for (const variant of derived.variants) {
						await writeFileAtomically(
							resolveMediaVariantPath(row.assetKey, variant.width, options.storageDir),
							variant.data
						);
					}
					await tx
						.update(mediaAssets)
						.set({
							placeholder: derived.placeholder,
							accentHue: derived.accent?.hue ?? null,
							accentChroma: derived.accent?.chroma ?? null,
							lqip: derived.lqip,
							variantWidths: derived.variants.map((variant) => variant.width)
						})
						.where(and(eq(mediaAssets.assetKey, row.assetKey), isNull(mediaAssets.placeholder)));
				});
				result.updated++;
			} catch (error) {
				result.failed++;
				logger.warn('Media backfill failed for one asset', {
					asset_key: row.assetKey,
					error: error instanceof Error ? error.message : String(error)
				});
			}
		}
		options.onProgress?.(result.updated);
	}

	return result;
}
