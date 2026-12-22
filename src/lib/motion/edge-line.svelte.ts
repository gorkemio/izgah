import { effectsReduced } from './index.ts';
import { Settle } from './settle.svelte.ts';

/** Settle times of the two edges: the leading one lands within 200 ms, the other catches up. */
const LEAD = 200;
const TAIL = 340;

/**
 * A line under or beside the active item of a list. Each edge follows its own spring and the one
 * facing the new item leads, so the line stretches toward it and gathers there (izgah-ui-v6.md
 * §17.2). Draw it one pixel long with `translate: {start}px` and `scale: {size}`.
 *
 * Adapted from xevrion/ui-lab src/lab/components/sliding-tabs.tsx (MIT, © 2026 Yash Bavadiya);
 * found via https://21st.dev/@xevrion/components/xevrion-sliding-tabs
 */
export class EdgeLine {
	#from = new Settle();
	#to = new Settle();

	get start(): number {
		return this.#from.current;
	}

	get size(): number {
		return Math.max(this.#to.current - this.#from.current, 0);
	}

	moveTo(start: number, end: number, instant: boolean): void {
		if (instant || effectsReduced()) {
			this.#from.set(start, 0);
			this.#to.set(end, 0);
			return;
		}
		if (start === this.#from.target && end === this.#to.target) {
			return;
		}
		const forward = end > this.#to.target;
		this.#from.set(start, forward ? TAIL : LEAD);
		this.#to.set(end, forward ? LEAD : TAIL);
	}
}
