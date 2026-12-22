/**
 * Black bars above and below a video poster (docs/designs/izgah-ui-v6.md §9, §18.6). Providers put
 * wide videos into 4:3 posters; the bars are cut off before the poster is stored.
 */
import sharp from 'sharp';
import { detectRasterFormat, MAX_INPUT_PIXELS } from '#lib/server/media/storage.ts';

/** Posters at least this wide for their height are not boxed. */
const BOXED_MAX_RATIO = 1.5;
/** What is left without the bars has to be a wide picture. */
const CONTENT_MIN_RATIO = 1.6;
/** Highest luminance (0–255) of a bar; compression noise stays below it. */
const BAR_MAX_LUMINANCE = 24;
/** The two bars may differ by this share of the height. */
const BAR_MAX_DIFFERENCE = 0.03;

/** Rows of black at the top and bottom of a greyscale picture, or null when it is not boxed. */
export function letterboxBars(
	grey: Uint8Array,
	width: number,
	height: number
): { top: number; bottom: number } | null {
	if (width <= 0 || height <= 0 || width / height > BOXED_MAX_RATIO) return null;

	const isBlack = (row: number): boolean => {
		for (let i = row * width; i < (row + 1) * width; i++) {
			if (grey[i] > BAR_MAX_LUMINANCE) return false;
		}
		return true;
	};
	let top = 0;
	while (top < height && isBlack(top)) top++;
	let bottom = 0;
	while (bottom < height - top && isBlack(height - 1 - bottom)) bottom++;

	const left = height - top - bottom;
	if (top === 0 || bottom === 0 || left <= 0) return null;
	if (Math.abs(top - bottom) > height * BAR_MAX_DIFFERENCE) return null;
	return width / left >= CONTENT_MIN_RATIO ? { top, bottom } : null;
}

/** The poster without its bars; the same bytes when there are none. */
export async function trimLetterbox(bytes: Uint8Array): Promise<Uint8Array> {
	const format = detectRasterFormat(bytes);
	if (!format) return bytes;
	const options = { limitInputPixels: MAX_INPUT_PIXELS, animated: false } as const;
	const metadata = await sharp(bytes, options).metadata();
	const { width, height } = metadata;
	if (metadata.format !== format || (metadata.orientation ?? 1) !== 1) return bytes;
	if (width / height > BOXED_MAX_RATIO) return bytes;

	const grey = await sharp(bytes, options).greyscale().raw().toBuffer({ resolveWithObject: true });
	if (grey.info.channels !== 1) return bytes;
	const bars = letterboxBars(grey.data, width, height);
	if (!bars) return bytes;
	return sharp(bytes, options)
		.extract({ left: 0, top: bars.top, width, height: height - bars.top - bars.bottom })
		.png()
		.toBuffer();
}
