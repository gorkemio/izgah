import { displayHost, type PageIcon } from './cini';

/**
 * The colour of an icon as a `--tint` value, or null for a monochrome one. The rules follow the
 * server's `src/lib/server/media/colour.ts` (docs/designs/izgah-ui-v6.md §1) without its library:
 * only visibly coloured pixels vote, for a hue, and the chroma stays between 0.03 and 0.14.
 */
export function iconTint(rgba: ArrayLike<number>): string | null {
	const linear = (channel: number) => {
		const c = channel / 255;
		return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
	};
	// Votes per 15° of hue: weight, and the weighted OKLab a and b.
	const bins = Array.from({ length: 24 }, () => [0, 0, 0] as [number, number, number]);
	let opaque = 0;
	let coloured = 0;
	for (let i = 0; i + 3 < rgba.length; i += 4) {
		if (rgba[i + 3]! < 255) continue;
		opaque++;
		const r = linear(rgba[i]!);
		const g = linear(rgba[i + 1]!);
		const b = linear(rgba[i + 2]!);
		const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
		const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
		const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
		const labA = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
		const labB = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
		const chroma = Math.hypot(labA, labB);
		if (chroma < 0.04 || 0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s < 0.18) continue;
		coloured++;
		const bin = bins[Math.floor((Math.atan2(labB, labA) / Math.PI + 1) * 12) % 24]!;
		bin[0] += chroma;
		bin[1] += chroma * labA;
		bin[2] += chroma * labB;
	}
	if (coloured === 0 || coloured / opaque < 0.015) return null;
	const [weight, a, b] = bins.reduce((best, bin) => (bin[0] > best[0] ? bin : best));
	const chroma = Math.min(Math.hypot(a, b) / weight, 0.14);
	const hue = (Math.atan2(b, a) * 180) / Math.PI;
	return `oklch(0.6 ${chroma.toFixed(3)} ${Math.round(hue + 360) % 360})`;
}

/**
 * The icon the browser hands over with the tab. Only a `data:` address is used (Firefox gives one):
 * loading any other would be a request to the site, and the extension talks only to the team's
 * server (extensions/README.md, "Store listing").
 */
export async function readPageIcon(
	doc: Document,
	pageUrl: string,
	iconUrl: string | null | undefined
): Promise<PageIcon | null> {
	if (!iconUrl?.startsWith('data:image/')) return null;
	try {
		const img = doc.createElement('img');
		img.src = iconUrl;
		await img.decode();
		const canvas = doc.createElement('canvas');
		canvas.width = canvas.height = 32;
		const context = canvas.getContext('2d')!;
		context.drawImage(img, 0, 0, 32, 32);
		const tint = iconTint(context.getImageData(0, 0, 32, 32).data);
		return { host: displayHost(pageUrl), src: iconUrl, tint };
	} catch {
		return null;
	}
}
