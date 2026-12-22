import { describe, expect, it } from 'vitest';
import { MAX_TILT, tiltAngles } from '#lib/motion/pointer.ts';

const box = { left: 100, top: 50, width: 200, height: 100 };

describe('tiltAngles (izgah-ui-v6.md §18.4)', () => {
	it('is flat in the middle', () => {
		expect(tiltAngles(box, 200, 100)).toEqual({ rotateX: 0, rotateY: 0 });
	});

	it('reaches the maximum at the edges and sinks the side under the pointer', () => {
		expect(tiltAngles(box, 300, 50)).toEqual({ rotateX: MAX_TILT, rotateY: MAX_TILT });
		expect(tiltAngles(box, 100, 150)).toEqual({ rotateX: -MAX_TILT, rotateY: -MAX_TILT });
	});

	it('never tilts further than the maximum outside the box', () => {
		expect(tiltAngles(box, 900, -400, 3)).toEqual({ rotateX: 3, rotateY: 3 });
	});

	it('stays flat for a box without a size', () => {
		expect(tiltAngles({ left: 0, top: 0, width: 0, height: 0 }, 5, 5)).toEqual({
			rotateX: 0,
			rotateY: 0
		});
	});
});
