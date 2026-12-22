import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import {
	ACCENT_LIGHTNESS,
	clampAccent,
	extractImageColours,
	linearRgbFromOklch,
	MAX_ACCENT_CHROMA,
	NEUTRAL_CHROMA,
	oklchFromRgb
} from '../../src/lib/server/media/colour';
import { mediaKind } from '../../src/lib/feed/media-kind';

/** The strongest content tint v6 allows on a card surface (docs/designs/izgah-ui-v6.md §1). */
const MAX_TINT = 0.08;

function hexToRgb(hex: string): [number, number, number] {
	const value = Number.parseInt(hex.slice(1), 16);
	return [(value >> 16) & 0xff, (value >> 8) & 0xff, value & 0xff];
}

function luminanceFromLinear([r, g, b]: [number, number, number]): number {
	const clamp = (v: number) => Math.min(1, Math.max(0, v));
	return 0.2126 * clamp(r) + 0.7152 * clamp(g) + 0.0722 * clamp(b);
}

function luminanceFromHex(hex: string): number {
	const [r, g, b] = hexToRgb(hex).map((c) => {
		const v = c / 255;
		return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4;
	});
	return luminanceFromLinear([r, g, b]);
}

function contrast(a: number, b: number): number {
	const [hi, lo] = a > b ? [a, b] : [b, a];
	return (hi + 0.05) / (lo + 0.05);
}

/** `color-mix(in oklab, accent MAX_TINT, card)`, as the card surface will draw it. */
function tintedCardLuminance(card: string, hue: number, chroma: number, lightness: number): number {
	const base = oklchFromRgb(...hexToRgb(card));
	const rad = (hue * Math.PI) / 180;
	const baseA = base.c * Math.cos((base.h * Math.PI) / 180);
	const baseB = base.c * Math.sin((base.h * Math.PI) / 180);
	const l = base.l * (1 - MAX_TINT) + lightness * MAX_TINT;
	const a = baseA * (1 - MAX_TINT) + chroma * Math.cos(rad) * MAX_TINT;
	const b = baseB * (1 - MAX_TINT) + chroma * Math.sin(rad) * MAX_TINT;
	const c = Math.hypot(a, b);
	const h = (Math.atan2(b, a) * 180) / Math.PI;
	return luminanceFromLinear(linearRgbFromOklch({ l, c, h: h < 0 ? h + 360 : h }));
}

const tokens = JSON.parse(fs.readFileSync(path.resolve('tokens/izgah.json'), 'utf8')) as {
	v5: { themes: Record<string, Record<'dark' | 'light', Record<string, string>>> };
};
const surfaces = Object.entries(tokens.v5.themes).flatMap(([theme, schemes]) =>
	(['light', 'dark'] as const).map((scheme) => ({
		name: `${theme}/${scheme}`,
		lightness: scheme === 'light' ? ACCENT_LIGHTNESS[0] : ACCENT_LIGHTNESS[1],
		card: schemes[scheme].card,
		'card-foreground': schemes[scheme]['card-foreground'],
		'muted-foreground': schemes[scheme]['muted-foreground']
	}))
);

describe('content colour (izgah-ui-v6.md §1)', () => {
	it('treats low-chroma colours as neutral and caps loud ones', () => {
		expect(clampAccent({ l: 0.6, c: NEUTRAL_CHROMA - 0.001, h: 120 })).toBeNull();
		expect(clampAccent({ l: 0.6, c: Number.NaN, h: 120 })).toBeNull();
		const loud = clampAccent({ l: 0.6, c: 0.35, h: 250 });
		expect(loud).not.toBeNull();
		expect(loud!.chroma).toBeLessThanOrEqual(MAX_ACCENT_CHROMA * 1000);
	});

	it('keeps every hue inside sRGB at both theme lightnesses and inside the column check', () => {
		for (let hue = 0; hue < 360; hue++) {
			const accent = clampAccent({ l: 0.6, c: 0.4, h: hue });
			if (!accent) continue;
			expect(accent.hue).toBe(hue);
			expect(accent.chroma).toBeGreaterThanOrEqual(30);
			expect(accent.chroma).toBeLessThanOrEqual(140);
			for (const lightness of ACCENT_LIGHTNESS) {
				const rgb = linearRgbFromOklch({ l: lightness, c: accent.chroma / 1000, h: hue });
				for (const channel of rgb) {
					expect(channel).toBeGreaterThanOrEqual(-1e-3);
					expect(channel).toBeLessThanOrEqual(1 + 1e-3);
				}
			}
		}
	});

	it('keeps card text readable on the strongest tint for every hue', () => {
		for (const surface of surfaces) {
			for (let hue = 0; hue < 360; hue += 3) {
				const accent = clampAccent({ l: 0.6, c: 0.4, h: hue });
				if (!accent) continue;
				const tinted = tintedCardLuminance(
					surface.card,
					accent.hue,
					accent.chroma / 1000,
					surface.lightness
				);
				expect(
					contrast(tinted, luminanceFromHex(surface['card-foreground'])),
					`${surface.name} text at hue ${hue}`
				).toBeGreaterThanOrEqual(4.5);
				expect(
					contrast(tinted, luminanceFromHex(surface['muted-foreground'])),
					`${surface.name} muted text at hue ${hue}`
				).toBeGreaterThanOrEqual(4.5);
			}
		}
	});

	it('takes the accent from the picture, not from the slightly tinted page around it', async () => {
		const page = (background: { r: number; g: number; b: number }, side: number) =>
			sharp({ create: { width: 200, height: 100, channels: 3, background } })
				.composite([
					{
						input: {
							create: { width: side, height: side, channels: 3, background: '#e2571e' }
						},
						left: 20,
						top: 20
					}
				])
				.png()
				.toBuffer();
		const orange = await extractImageColours(await page({ r: 246, g: 249, b: 255 }, 40));
		expect(orange.accent?.hue).toBeGreaterThan(30);
		expect(orange.accent?.hue).toBeLessThan(60);
		// A speck of colour does not tint the whole card.
		const speck = await extractImageColours(await page({ r: 12, g: 12, b: 20 }, 8));
		expect(speck.accent).toBeNull();
	});

	it('extracts a placeholder and accent from a coloured image and none from a grey one', async () => {
		const red = await sharp({
			create: { width: 64, height: 32, channels: 3, background: { r: 200, g: 40, b: 40 } }
		})
			.png()
			.toBuffer();
		const colours = await extractImageColours(red);
		expect(colours.placeholder).toBe('#c82828');
		expect(colours.accent).not.toBeNull();
		expect(colours.accent!.hue).toBeGreaterThanOrEqual(15);
		expect(colours.accent!.hue).toBeLessThanOrEqual(40);

		const grey = await sharp({
			create: { width: 32, height: 32, channels: 3, background: { r: 120, g: 120, b: 120 } }
		})
			.png()
			.toBuffer();
		expect(await extractImageColours(grey)).toEqual({ placeholder: '#787878', accent: null });
	});

	it('ignores transparent pixels', async () => {
		const clear = await sharp({
			create: { width: 16, height: 16, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } }
		})
			.png()
			.toBuffer();
		expect(await extractImageColours(clear)).toEqual({ placeholder: '#808080', accent: null });
	});
});

describe('media kind (izgah-ui-v6.md §2.1)', () => {
	const base = { contentType: 'web' as const, imageWidth: null, imageHeight: null, iconPx: null };

	it('follows the cover decision tree', () => {
		expect(mediaKind({ ...base, contentType: 'repo', imageWidth: 1200, imageHeight: 600 })).toBe(
			'repo'
		);
		expect(mediaKind({ ...base, contentType: 'video', imageWidth: 480, imageHeight: 360 })).toBe(
			'video'
		);
		expect(mediaKind({ ...base, contentType: 'video', imageWidth: 200, imageHeight: 150 })).toBe(
			'thumb'
		);
		expect(mediaKind({ ...base, imageWidth: 1200, imageHeight: 630 })).toBe('cover');
		expect(mediaKind({ ...base, imageWidth: 600, imageHeight: 400 })).toBe('cover');
		expect(mediaKind({ ...base, imageWidth: 1200, imageHeight: 400 })).toBe('thumb');
		expect(mediaKind({ ...base, imageWidth: 500, imageHeight: 260 })).toBe('thumb');
		expect(mediaKind({ ...base, imageWidth: 400, imageHeight: 400 })).toBe('thumb');
		expect(mediaKind({ ...base, imageWidth: 120, imageHeight: 120, iconPx: 64 })).toBe('tile-icon');
		expect(mediaKind({ ...base, iconPx: 32 })).toBe('tile-icon');
		expect(mediaKind({ ...base, iconPx: 16 })).toBe('tile-monogram');
		expect(mediaKind(base)).toBe('tile-monogram');
	});
});

describe('feed card data (izgah-ui-v6.md §9)', () => {
	it('estimates reading time from the kept page text', async () => {
		const { readingMinutes, MAX_READING_MINUTES } =
			await import('../../src/lib/server/feed/select');
		expect(readingMinutes(null)).toBeNull();
		expect(readingMinutes(400)).toBeNull();
		expect(readingMinutes(700)).toBe(1);
		expect(readingMinutes(6000)).toBe(5);
		expect(readingMinutes(20_000)).toBe(MAX_READING_MINUTES);
	});

	it('derives a section tone unless the admin chose one', async () => {
		const { avatarTone, sectionTone } = await import('../../src/lib/format/avatar');
		expect(sectionTone({ id: 'abc', tone: null })).toBe(avatarTone('abc'));
		expect(sectionTone({ id: 'abc', tone: 3 })).toBe(3);
	});
});
