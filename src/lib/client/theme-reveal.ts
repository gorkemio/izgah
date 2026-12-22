/*
 * A theme change opens as a circle from the control that made it (docs/designs/izgah-ui-v6.md
 * §18.4): a view transition whose new picture grows by `clip-path`. Without view transitions, under
 * reduced effects or without a control to start from the theme simply changes.
 */
import { tick } from 'svelte';
import { effectsReduced, DURATION, EASE } from '#lib/motion/index.ts';

export interface RevealOrigin {
	x: number;
	y: number;
}

/** The middle of an element, for a reveal that starts there. */
export function originOf(element: Element | null | undefined): RevealOrigin | undefined {
	const box = element?.getBoundingClientRect();
	return box && box.width > 0
		? { x: box.left + box.width / 2, y: box.top + box.height / 2 }
		: undefined;
}

/** The radius of a circle at `origin` that reaches the farthest corner of the window. */
export function revealRadius(origin: RevealOrigin, width: number, height: number): number {
	return Math.hypot(Math.max(origin.x, width - origin.x), Math.max(origin.y, height - origin.y));
}

export function revealTheme(origin: RevealOrigin | undefined, change: () => void): void {
	const root = document.documentElement;
	if (!origin || typeof document.startViewTransition !== 'function' || effectsReduced()) {
		change();
		return;
	}
	root.dataset.vtTheme = '';
	const transition = document.startViewTransition(async () => {
		change();
		await tick();
	});
	const radius = revealRadius(origin, window.innerWidth, window.innerHeight);
	const at = `at ${origin.x}px ${origin.y}px`;
	transition.ready
		.then(() =>
			root.animate(
				{ clipPath: [`circle(0px ${at})`, `circle(${radius}px ${at})`] },
				{
					duration: DURATION.reveal,
					easing: EASE.move,
					pseudoElement: '::view-transition-new(root)'
				}
			)
		)
		// Skipped by a newer transition or a hidden tab: the theme has changed all the same.
		.catch(() => {});
	void transition.finished
		.catch(() => {})
		.finally(() => {
			delete root.dataset.vtTheme;
		});
}
