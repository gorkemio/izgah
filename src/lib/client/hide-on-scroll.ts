/*
 * A bar that leaves while the page scrolls down and returns as soon as it scrolls up
 * (docs/designs/izgah-ui-v6.md §17.2).
 *
 * Adapted from ddoemonn/interior components/interior/hide-on-scroll.tsx (MIT, © 2026 ozzy); found
 * via https://21st.dev/@ddoemonn/components/hide-on-scroll
 */
import type { Attachment } from 'svelte/attachments';
import { effectsReduced } from '#lib/motion/index.ts';

/** Travel in one direction before the bar reacts, and the top of the page where it always stays. */
const HIDE_AFTER = 14;
const SHOW_AFTER = 10;
const TOP_GUARD = 24;

export interface ScrollTrack {
	/** The last position that counted. */
	y: number;
	/** How far the page has moved in its current direction. */
	travel: number;
	hidden: boolean;
}

/** The next state after a scroll to `y` on a page that can scroll to `max`. */
export function trackScroll(track: ScrollTrack, y: number, max: number): ScrollTrack {
	if (max <= TOP_GUARD || y <= TOP_GUARD) {
		// The rubber band above the top of the page on iOS reports a negative position.
		return { y: Math.max(y, 0), travel: 0, hidden: false };
	}
	if (y > max) {
		return track;
	}
	const step = y - track.y;
	const travel = Math.sign(step) === Math.sign(track.travel) ? track.travel + step : step;
	if (travel >= HIDE_AFTER) {
		return { y, travel: 0, hidden: true };
	}
	if (travel <= -SHOW_AFTER) {
		return { y, travel: 0, hidden: false };
	}
	return { y, travel, hidden: track.hidden };
}

/**
 * Marks the element with `data-hidden` while it should be away. It stays while it has focus or a
 * menu or dialog is open, and always under reduced effects.
 */
export function hideOnScroll(): Attachment<HTMLElement> {
	return (node) => {
		let track: ScrollTrack = { y: window.scrollY, travel: 0, hidden: false };
		let frame = 0;

		const held = () =>
			effectsReduced() ||
			node.contains(document.activeElement) ||
			document.querySelector(':popover-open, dialog:modal') !== null;

		function update(): void {
			frame = 0;
			const max = document.documentElement.scrollHeight - window.innerHeight;
			track = trackScroll(track, window.scrollY, max);
			if (track.hidden && held()) {
				track = { ...track, hidden: false };
			}
			node.toggleAttribute('data-hidden', track.hidden);
		}

		const schedule = () => {
			frame ||= requestAnimationFrame(update);
		};
		window.addEventListener('scroll', schedule, { passive: true });
		window.addEventListener('resize', schedule);
		node.addEventListener('focusin', schedule);
		return () => {
			cancelAnimationFrame(frame);
			window.removeEventListener('scroll', schedule);
			window.removeEventListener('resize', schedule);
			node.removeEventListener('focusin', schedule);
		};
	};
}
