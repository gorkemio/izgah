/**
 * Real previews for `pnpm seed:demo --live`, fetched with the app's own unfurl code. They are stored
 * only in the local media directory and database; the repository never contains them.
 */
import type { StoredThumbnailAsset } from '#lib/server/media/storage.ts';
import { unfurlTargetUrl, type UnfurlMetadata } from '#lib/server/unfurl/adapters/index.ts';
import { storePreviewImage } from '#lib/server/unfurl/preview-image.ts';
import type { DemoShare } from './content.ts';

export interface LivePreview {
	metadata: UnfurlMetadata;
	asset: StoredThumbnailAsset | null;
	/** Why there is no picture, when one was expected. */
	problem: string | null;
}

function reason(error: unknown): string {
	return error instanceof Error ? error.message : String(error);
}

/** The preview, or the reason why the page could not be read. */
export async function fetchLivePreview(share: DemoShare): Promise<LivePreview | string> {
	let metadata: UnfurlMetadata;
	try {
		({ metadata } = await unfurlTargetUrl(share.url));
	} catch (error) {
		return reason(error);
	}
	try {
		const asset = await storePreviewImage(metadata, { isVideo: share.type === 'video' });
		return { metadata, asset, problem: null };
	} catch (error) {
		return { metadata, asset: null, problem: reason(error) };
	}
}

/** Runs `task` for every item, at most `limit` at a time, and keeps the order of the results. */
export async function mapLimited<T, R>(
	items: readonly T[],
	limit: number,
	task: (item: T) => Promise<R>
): Promise<R[]> {
	const results = new Array<R>(items.length);
	let next = 0;
	const run = async () => {
		while (next < items.length) {
			const index = next++;
			results[index] = await task(items[index]!);
		}
	};
	await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
	return results;
}
