import { criticalSpring } from './index.ts';

/**
 * A number that follows its target on a critically damped spring (izgah-ui-v6.md §6): no bounce,
 * the same settle time at any frame rate, and a new target keeps the current velocity.
 */
export class Settle {
	current = $state(0);
	#target = 0;
	#offset = 0;
	#velocity = 0;
	#settle = 0;
	#start = 0;
	#frame = 0;

	constructor(value = 0) {
		this.current = value;
		this.#target = value;
	}

	get target(): number {
		return this.#target;
	}

	/** Moves toward `target`, settling in about `settleMs`; zero jumps there. */
	set(target: number, settleMs: number): void {
		const now = performance.now();
		const velocity = this.#settle > 0 ? this.#sample(now).velocity : 0;
		cancelAnimationFrame(this.#frame);
		this.#target = target;
		if (settleMs <= 0 || typeof requestAnimationFrame === 'undefined') {
			this.#settle = 0;
			this.current = target;
			return;
		}
		this.#offset = this.current - target;
		this.#velocity = velocity;
		this.#settle = settleMs;
		this.#start = now;
		this.#frame = requestAnimationFrame(this.#tick);
	}

	#sample(now: number) {
		return criticalSpring(this.#offset, this.#velocity, this.#settle, (now - this.#start) / 1000);
	}

	#tick = (now: number) => {
		const { offset, velocity } = this.#sample(now);
		if (Math.abs(offset) < 0.05 && Math.abs(velocity) < 1) {
			this.#settle = 0;
			this.current = this.#target;
			return;
		}
		this.current = this.#target + offset;
		this.#frame = requestAnimationFrame(this.#tick);
	};
}
