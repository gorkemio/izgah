/*
 * The only module that imports `motion` (docs/designs/izgah-ui-v6.md §18.5). It loads after the
 * page through `pointer.ts`, so none of it counts towards the first load; `pnpm size` holds it to
 * its own budget.
 *
 * Tilt adapted from ibelick/motion-primitives/components/core/tilt.tsx (MIT, © 2024 ibelick);
 * found via https://21st.dev/@ibelick/components/tilt
 */
import { springValue, styleEffect } from 'motion';

/** Follows the pointer closely and settles with a hint of overshoot. */
const TILT_SPRING = { stiffness: 220, damping: 20, mass: 0.7 };
/** Critically damped: a highlight glides, it does not bounce. */
const GLIDE_SPRING = { stiffness: 520, damping: 44, mass: 0.9 };

export interface TiltSpring {
	/** Aims at the given angles in degrees. */
	set(rotateX: number, rotateY: number): void;
	destroy(): void;
}

/** Two springs that turn `element`; its parent holds the perspective. */
export function createTilt(element: HTMLElement): TiltSpring {
	const rotateX = springValue<number>(0, TILT_SPRING);
	const rotateY = springValue<number>(0, TILT_SPRING);
	const cancel = styleEffect(element, { rotateX, rotateY });
	return {
		set(nextX, nextY) {
			rotateX.set(nextX);
			rotateY.set(nextY);
		},
		destroy() {
			cancel();
			rotateX.destroy();
			rotateY.destroy();
			element.style.removeProperty('transform');
		}
	};
}

export interface GlideSpring {
	/** Moves to `top` px; `instant` places it there, for a highlight that was hidden. */
	moveTo(top: number, instant: boolean): void;
	destroy(): void;
}

/** One spring that moves `element` down and up a list. */
export function createGlide(element: HTMLElement): GlideSpring {
	const y = springValue<number>(0, GLIDE_SPRING);
	const cancel = styleEffect(element, { y });
	return {
		moveTo(top, instant) {
			if (instant) {
				y.jump(top);
			} else {
				y.set(top);
			}
		},
		destroy() {
			cancel();
			y.destroy();
			element.style.removeProperty('transform');
		}
	};
}
