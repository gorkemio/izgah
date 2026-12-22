import { describe, expect, it } from 'vitest';
import { revealRadius } from '#lib/client/theme-reveal.ts';

describe('revealRadius', () => {
	it('reaches the farthest corner from any place', () => {
		expect(revealRadius({ x: 0, y: 0 }, 300, 400)).toBe(500);
		expect(revealRadius({ x: 300, y: 400 }, 300, 400)).toBe(500);
		expect(revealRadius({ x: 150, y: 200 }, 300, 400)).toBe(250);
	});
});
