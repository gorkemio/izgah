import { describe, expect, it } from 'vitest';
import { trackScroll, type ScrollTrack } from '#lib/client/hide-on-scroll.ts';

const PAGE = 2000;
const start: ScrollTrack = { y: 300, travel: 0, hidden: false };
const scroll = (from: ScrollTrack, ...positions: number[]) =>
	positions.reduce((track, y) => trackScroll(track, y, PAGE), from);

describe('trackScroll', () => {
	it('hides after a real move down, also one made of small steps', () => {
		expect(scroll(start, 310).hidden).toBe(false);
		expect(scroll(start, 306, 312, 318).hidden).toBe(true);
	});

	it('returns after a short move up', () => {
		const hidden = scroll(start, 320);
		expect(hidden.hidden).toBe(true);
		expect(scroll(hidden, 315).hidden).toBe(true);
		expect(scroll(hidden, 315, 309).hidden).toBe(false);
	});

	it('starts to count again when the direction changes', () => {
		expect(scroll(start, 310, 306, 314).hidden).toBe(false);
	});

	it('always shows near the top, on short pages and over the iOS rubber band', () => {
		const hidden = scroll(start, 320);
		expect(scroll(hidden, 20).hidden).toBe(false);
		expect(scroll(hidden, -40)).toEqual({ y: 0, travel: 0, hidden: false });
		expect(trackScroll(hidden, 330, 10).hidden).toBe(false);
	});

	it('ignores the bounce below the end of the page', () => {
		const hidden = scroll(start, PAGE);
		expect(scroll(hidden, PAGE + 30, PAGE).hidden).toBe(true);
	});
});
