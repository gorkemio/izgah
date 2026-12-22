import type { FeedResource } from '#lib/types/feed.ts';

/** The stored preview with its narrower copies, as `<img>` attributes (izgah-ui-v6.md §2.4). */
export function pictureSource(
	resource: Pick<FeedResource, 'thumbnailAssetKey' | 'thumbnailWidth' | 'thumbnailHeight' | 'media'>
): { src: string; srcset: string | undefined; width: number; height: number } | null {
	const { thumbnailAssetKey: key, thumbnailWidth: width, thumbnailHeight: height } = resource;
	if (!key || !width || !height) return null;
	const src = `/media/thumbnails/${encodeURIComponent(key)}`;
	const copies = resource.media.variants.map((w) => `${src}?w=${w} ${w}w`);
	return {
		src,
		srcset: copies.length > 0 ? [...copies, `${src} ${width}w`].join(', ') : undefined,
		width,
		height
	};
}
