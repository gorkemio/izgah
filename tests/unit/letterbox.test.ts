import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { letterboxBars, trimLetterbox } from '#lib/server/media/letterbox.ts';

/** A poster with `bar` black rows above and below a picture. */
async function poster(width: number, height: number, bar: number, bottomBar = bar) {
	const picture = await sharp({
		create: {
			width,
			height: height - bar - bottomBar,
			channels: 3,
			background: { r: 40, g: 120, b: 200 }
		}
	})
		.png()
		.toBuffer();
	return sharp({ create: { width, height, channels: 3, background: { r: 0, g: 0, b: 0 } } })
		.composite([{ input: picture, top: bar, left: 0 }])
		.jpeg()
		.toBuffer();
}

async function size(bytes: Uint8Array) {
	const { width, height } = await sharp(bytes).metadata();
	return { width, height };
}

describe('trimLetterbox (izgah-ui-v6.md §18.6)', () => {
	it('cuts the bars a 4:3 poster puts around a wide video', async () => {
		expect(await size(await trimLetterbox(await poster(480, 360, 45)))).toEqual({
			width: 480,
			height: 270
		});
	});

	it('leaves posters without bars, with one bar, or already wide untouched', async () => {
		const plain = await poster(480, 360, 0);
		expect(await trimLetterbox(plain)).toBe(plain);
		const oneBar = await poster(480, 360, 90, 0);
		expect(await trimLetterbox(oneBar)).toBe(oneBar);
		const film = await poster(1280, 720, 92);
		expect(await trimLetterbox(film)).toBe(film);
	});

	it('does not take a dark picture for bars', () => {
		const grey = new Uint8Array(40 * 30);
		expect(letterboxBars(grey, 40, 30)).toBeNull();
	});
});
