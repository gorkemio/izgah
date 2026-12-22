/** Downloads a link's preview image and stores it (docs/designs/izgah-ui-v6.md §9). */
import { trimLetterbox } from '#lib/server/media/letterbox.ts';
import {
	processAndWriteThumbnailToDisk,
	type MediaDiskCheckOptions,
	type StoredThumbnailAsset
} from '#lib/server/media/storage.ts';
import type { UnfurlMetadata } from '#lib/server/unfurl/adapters/types.ts';
import {
	MAX_IMAGE_BYTES,
	safeFetchBytes,
	type SafeFetchOptions
} from '#lib/server/unfurl/safe-fetch.ts';

/**
 * Tries the large image first, then the one the page names. Returns null when neither exists or the
 * disk is nearly full; throws when the last one cannot be fetched or decoded.
 */
export async function storePreviewImage(
	metadata: Pick<UnfurlMetadata, 'thumbnailUrl' | 'largeThumbnailUrl'>,
	options: {
		isVideo: boolean;
		safeFetchOptions?: SafeFetchOptions;
		mediaOptions?: MediaDiskCheckOptions;
	}
): Promise<StoredThumbnailAsset | null> {
	const urls = [metadata.largeThumbnailUrl, metadata.thumbnailUrl].filter(
		(url): url is string => typeof url === 'string'
	);
	for (const [index, url] of urls.entries()) {
		try {
			const response = await safeFetchBytes(url, {
				...options.safeFetchOptions,
				maxBytes: MAX_IMAGE_BYTES
			});
			if (response.status < 200 || response.status >= 300) continue;
			const bytes = options.isVideo ? await trimLetterbox(response.bytes) : response.bytes;
			const written = await processAndWriteThumbnailToDisk(bytes, options.mediaOptions);
			return written.status === 'stored' ? written.asset : null;
		} catch (error) {
			const isLast = index === urls.length - 1;
			if (isLast || options.safeFetchOptions?.signal?.aborted) throw error;
		}
	}
	return null;
}
