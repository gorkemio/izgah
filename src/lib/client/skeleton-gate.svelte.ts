/*
 * When a skeleton shows (docs/designs/izgah-ui-v6.md §17.2): not for a wait shorter than 120 ms, and
 * once it is there for at least 380 ms, so nothing flashes.
 *
 * Adapted from ddoemonn/interior components/interior/skeleton-swap.tsx (MIT, © 2026 ozzy); found
 * via https://21st.dev/@ddoemonn/components/skeleton-swap
 */
const SHOW_AFTER = 120;
const STAY = 380;

/** Milliseconds until a skeleton that has been there for `shownFor` shows or leaves. */
export function gateDelay(waiting: boolean, shownFor: number): number {
	return waiting ? SHOW_AFTER : Math.max(0, STAY - shownFor);
}

/** Create it while a component initialises; `pending` says whether the content is still missing. */
export class SkeletonGate {
	visible = $state(false);

	constructor(pending: () => boolean) {
		let shownAt = 0;
		$effect(() => {
			const waiting = pending();
			if (waiting === this.visible) {
				return;
			}
			const timer = setTimeout(
				() => {
					shownAt = performance.now();
					this.visible = waiting;
				},
				gateDelay(waiting, performance.now() - shownAt)
			);
			return () => clearTimeout(timer);
		});
	}
}
