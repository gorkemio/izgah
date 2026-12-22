import {
	argbFromRgb,
	DislikeAnalyzer,
	Hct,
	QuantizerCelebi,
	Score
} from '@material/material-color-utilities';
import sharp from 'sharp';

/**
 * Content colour (docs/designs/izgah-ui-v6.md §1): a placeholder colour and an accent for every
 * stored image, computed once when the image is written.
 */

/** OKLCH accent, chroma × 1000 as stored. */
export interface StoredAccent {
	hue: number;
	chroma: number;
}

export interface ImageColours {
	/** Mean colour as `#rrggbb`, shown while the image loads. */
	placeholder: string;
	/** Null when the image has no usable colour (greyscale, or too little chroma). */
	accent: StoredAccent | null;
}

/** Below this OKLCH chroma an image counts as neutral. */
export const NEUTRAL_CHROMA = 0.03;
/** The accent never gets louder than this, whatever the image. */
export const MAX_ACCENT_CHROMA = 0.14;
/** Theme lightness at which accents are drawn (light, dark); each stored chroma fits sRGB at both. */
export const ACCENT_LIGHTNESS = [0.5, 0.8] as const;

const SENTINEL = 0x00000000;
const SAMPLE_SIZE = 64;
/**
 * Only visibly coloured pixels vote for the accent. Without this a slightly blue white page would
 * outvote the picture on it, and dark noise a black one.
 */
const COLOURED = { minChroma: 0.04, minLightness: 0.18 } as const;
/** An image with a smaller share of coloured pixels is neutral. */
const MIN_COLOURED_SHARE = 0.015;

function toLinear(channel: number): number {
	const c = channel / 255;
	return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
}

export interface Oklch {
	l: number;
	c: number;
	h: number;
}

export function oklchFromRgb(r: number, g: number, b: number): Oklch {
	const lr = toLinear(r);
	const lg = toLinear(g);
	const lb = toLinear(b);
	const l = Math.cbrt(0.4122214708 * lr + 0.5363325363 * lg + 0.0514459929 * lb);
	const m = Math.cbrt(0.2119034982 * lr + 0.6806995451 * lg + 0.1073969566 * lb);
	const s = Math.cbrt(0.0883024619 * lr + 0.2817188376 * lg + 0.6299787005 * lb);
	const L = 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s;
	const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
	const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
	const c = Math.hypot(A, B);
	let h = (Math.atan2(B, A) * 180) / Math.PI;
	if (h < 0) h += 360;
	return { l: L, c, h };
}

/** Linear sRGB of an OKLCH colour; channels outside 0–1 mean it is out of gamut. */
export function linearRgbFromOklch({ l, c, h }: Oklch): [number, number, number] {
	const rad = (h * Math.PI) / 180;
	const A = c * Math.cos(rad);
	const B = c * Math.sin(rad);
	const l_ = (l + 0.3963377774 * A + 0.2158037573 * B) ** 3;
	const m_ = (l - 0.1055613458 * A - 0.0638541728 * B) ** 3;
	const s_ = (l - 0.0894841775 * A - 1.291485548 * B) ** 3;
	return [
		4.0767416621 * l_ - 3.3077115913 * m_ + 0.2309699292 * s_,
		-1.2684380046 * l_ + 2.6097574011 * m_ - 0.3413193965 * s_,
		-0.0041960863 * l_ - 0.7034186147 * m_ + 1.707614701 * s_
	];
}

function inSrgb(colour: Oklch): boolean {
	const epsilon = 1e-4;
	return linearRgbFromOklch(colour).every((v) => v >= -epsilon && v <= 1 + epsilon);
}

/** The largest chroma at this lightness and hue that stays inside sRGB. */
export function maxSrgbChroma(l: number, h: number): number {
	let low = 0;
	let high = 0.4;
	for (let i = 0; i < 24; i++) {
		const mid = (low + high) / 2;
		if (inSrgb({ l, c: mid, h })) low = mid;
		else high = mid;
	}
	return low;
}

/** Clamps an extracted colour to a stored accent, or null when it is neutral. */
export function clampAccent(colour: Oklch): StoredAccent | null {
	if (!(colour.c >= NEUTRAL_CHROMA)) return null;
	const hue = Math.round(colour.h) % 360;
	const ceiling = Math.min(
		MAX_ACCENT_CHROMA,
		...ACCENT_LIGHTNESS.map((lightness) => maxSrgbChroma(lightness, hue))
	);
	const chroma = Math.min(colour.c, ceiling);
	if (chroma < NEUTRAL_CHROMA) return null;
	return { hue, chroma: Math.floor(chroma * 1000) };
}

function hex(value: number): string {
	return Math.round(Math.min(255, Math.max(0, value)))
		.toString(16)
		.padStart(2, '0');
}

/** Placeholder and accent of an image (any format sharp reads). */
export async function extractImageColours(input: Buffer): Promise<ImageColours> {
	const { data, info } = await sharp(input, { animated: false })
		.resize(SAMPLE_SIZE, SAMPLE_SIZE, { fit: 'inside' })
		.ensureAlpha()
		.raw()
		.toBuffer({ resolveWithObject: true });

	const pixels: number[] = [];
	let sumR = 0;
	let sumG = 0;
	let sumB = 0;
	let opaque = 0;
	for (let i = 0; i + 3 < data.length; i += info.channels) {
		const alpha = data[i + 3];
		if (alpha < 255) continue;
		opaque++;
		sumR += data[i];
		sumG += data[i + 1];
		sumB += data[i + 2];
		pixels.push(argbFromRgb(data[i], data[i + 1], data[i + 2]));
	}

	if (opaque === 0) {
		return { placeholder: '#808080', accent: null };
	}

	const placeholder = `#${hex(sumR / opaque)}${hex(sumG / opaque)}${hex(sumB / opaque)}`;
	const coloured = new Map<number, number>();
	let colouredPixels = 0;
	for (const [argb, count] of QuantizerCelebi.quantize(pixels, 128)) {
		const { l, c } = oklchFromRgb((argb >> 16) & 0xff, (argb >> 8) & 0xff, argb & 0xff);
		if (c < COLOURED.minChroma || l < COLOURED.minLightness) continue;
		coloured.set(argb, count);
		colouredPixels += count;
	}
	if (colouredPixels / opaque < MIN_COLOURED_SHARE) {
		return { placeholder, accent: null };
	}
	const [best] = Score.score(coloured, {
		desired: 1,
		fallbackColorARGB: SENTINEL,
		filter: true
	});
	if (best === undefined || best === SENTINEL) {
		return { placeholder, accent: null };
	}

	const fixed = DislikeAnalyzer.fixIfDisliked(Hct.fromInt(best)).toInt();
	const accent = clampAccent(oklchFromRgb((fixed >> 16) & 0xff, (fixed >> 8) & 0xff, fixed & 0xff));
	return { placeholder, accent };
}
