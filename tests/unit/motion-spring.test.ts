import { describe, expect, it } from 'vitest';
import { criticalSpring } from '../../src/lib/motion/index.ts';

describe('criticalSpring (izgah-ui-v6.md §6)', () => {
	it('settles to 2 % of the distance at the settle time, from rest', () => {
		for (const settle of [200, 340]) {
			const { offset } = criticalSpring(100, 0, settle, settle / 1000);
			expect(Math.abs(offset)).toBeCloseTo(2, 1);
		}
	});

	it('never crosses the target when released from rest', () => {
		for (let ms = 0; ms <= 1000; ms += 5) {
			expect(criticalSpring(-80, 0, 200, ms / 1000).offset).toBeLessThanOrEqual(0);
		}
	});

	it('keeps the velocity it is given at the start', () => {
		const start = criticalSpring(0, 500, 200, 0);
		expect(start).toEqual({ offset: 0, velocity: 500 });
		const later = criticalSpring(0, 500, 200, 0.01);
		expect(later.offset).toBeGreaterThan(0);
	});

	it('continues the same path from any intermediate state, so frame timing never matters', () => {
		const whole = criticalSpring(60, -200, 340, 0.15);
		const first = criticalSpring(60, -200, 340, 0.07);
		const rest = criticalSpring(first.offset, first.velocity, 340, 0.08);
		expect(rest.offset).toBeCloseTo(whole.offset, 9);
		expect(rest.velocity).toBeCloseTo(whole.velocity, 9);
	});
});
