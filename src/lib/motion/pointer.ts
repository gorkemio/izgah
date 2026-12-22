/*
 * Pointer motion (docs/designs/izgah-ui-v6.md §18.4, §18.5): a cover that tilts under the pointer
 * and a highlight that glides between the rows of a list.
 *
 * Both are attachments (`{@attach tilt()}`). They answer only to a mouse or trackpad, do nothing
 * under reduced effects and get their springs from `springs.ts` once the page is idle, so a page is
 * complete without them.
 *
 * The gliding highlight is adapted from educlopez/smoothui
 * packages/smoothui/components/fluid-hover-highlight (MIT, © 2024 Eduardo Calvo); found via
 * https://21st.dev/@educalvolpz/components/fluid-hover-highlight
 */
import type { Attachment } from 'svelte/attachments';
import { whenIdle } from '#lib/client/idle.ts';
import { effectsReduced } from './index.ts';

type Springs = typeof import('./springs.ts');

let loading: Promise<Springs | null> | null = null;

/** Loads the springs once per page; a failed load leaves the page still and is tried again later. */
function loadSprings(): Promise<Springs | null> {
	loading ??= import('./springs.ts').catch(() => {
		loading = null;
		return null;
	});
	return loading;
}

function followsPointer(event: PointerEvent): boolean {
	return event.pointerType === 'mouse' && !effectsReduced();
}

/** The largest tilt of a cover in degrees (§18.4). */
export const MAX_TILT = 5;

/**
 * Tilt for a pointer at `x`, `y` inside a box: nothing in the middle, `max` degrees at an edge, and
 * the side under the pointer sinks, as if the pointer pressed on it.
 */
export function tiltAngles(
	box: { left: number; top: number; width: number; height: number },
	x: number,
	y: number,
	max: number = MAX_TILT
): { rotateX: number; rotateY: number } {
	if (box.width <= 0 || box.height <= 0) {
		return { rotateX: 0, rotateY: 0 };
	}
	const clamp = (value: number) => Math.min(0.5, Math.max(-0.5, value));
	const fromCentreX = clamp((x - box.left) / box.width - 0.5);
	const fromCentreY = clamp((y - box.top) / box.height - 0.5);
	return { rotateX: -fromCentreY * 2 * max || 0, rotateY: fromCentreX * 2 * max || 0 };
}

/**
 * Tilts the first child of the element under the pointer. The element itself stays flat, so the
 * measured box does not move with the tilt; give it a `perspective`.
 */
export function tilt(max: number = MAX_TILT): Attachment<HTMLElement> {
	return (node) => {
		let spring: ReturnType<Springs['createTilt']> | null = null;
		let detached = false;
		const cancelIdle = whenIdle(() => void loadSprings());

		async function follow(event: PointerEvent): Promise<void> {
			if (!followsPointer(event)) {
				spring?.set(0, 0);
				return;
			}
			const { clientX, clientY } = event;
			if (!spring) {
				const springs = await loadSprings();
				const target = node.firstElementChild;
				if (!springs || detached || spring || !(target instanceof HTMLElement)) return;
				spring = springs.createTilt(target);
			}
			const { rotateX, rotateY } = tiltAngles(node.getBoundingClientRect(), clientX, clientY, max);
			spring.set(rotateX, rotateY);
		}

		const rest = () => spring?.set(0, 0);
		const onmove = (event: PointerEvent) => void follow(event);
		node.addEventListener('pointermove', onmove, { passive: true });
		node.addEventListener('pointerleave', rest);
		node.addEventListener('pointercancel', rest);

		return () => {
			detached = true;
			cancelIdle();
			spring?.destroy();
			node.removeEventListener('pointermove', onmove);
			node.removeEventListener('pointerleave', rest);
			node.removeEventListener('pointercancel', rest);
		};
	};
}

/**
 * Moves the element's `[data-glide-highlight]` child to the row under the pointer. Rows match
 * `rowSelector`. While it runs the element carries `data-glide="on"`, so the rows can drop their own
 * hover ground; without it they keep it.
 */
export function glide(rowSelector: string): Attachment<HTMLElement> {
	return (node) => {
		let spring: ReturnType<Springs['createGlide']> | null = null;
		let row: Element | null = null;
		let detached = false;
		const cancelIdle = whenIdle(() => void loadSprings());

		async function follow(event: PointerEvent): Promise<void> {
			const next = event.target instanceof Element ? event.target.closest(rowSelector) : null;
			if (!followsPointer(event) || !next || !node.contains(next)) {
				rest();
				return;
			}
			if (next === row) return;
			const highlight = node.querySelector<HTMLElement>(':scope > [data-glide-highlight]');
			if (!highlight) return;
			const appearing = row === null;
			row = next;
			if (!spring) {
				const springs = await loadSprings();
				if (!springs || detached || row !== next) return;
				spring ??= springs.createGlide(highlight);
			}
			const top = next.getBoundingClientRect().top - node.getBoundingClientRect().top;
			highlight.style.blockSize = `${next.getBoundingClientRect().height}px`;
			spring.moveTo(top, appearing || node.dataset.glide !== 'on');
			node.dataset.glide = 'on';
		}

		function rest(): void {
			row = null;
			delete node.dataset.glide;
		}

		const onover = (event: PointerEvent) => void follow(event);
		node.addEventListener('pointerover', onover, { passive: true });
		node.addEventListener('pointerleave', rest);
		node.addEventListener('pointercancel', rest);

		return () => {
			detached = true;
			cancelIdle();
			spring?.destroy();
			rest();
			node.removeEventListener('pointerover', onover);
			node.removeEventListener('pointerleave', rest);
			node.removeEventListener('pointercancel', rest);
		};
	};
}
