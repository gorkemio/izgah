/*
 * The flight of the viewer's own new share (docs/designs/izgah-ui-v6.md §18.4): the card leaves the
 * composer, lands in its place in the feed and draws a trail behind it.
 */
import { DURATION, EASE, effectsReduced } from './index.ts';

/** Flies `entry` from the composer to where it already stands; does nothing under reduced effects. */
export function flyFromComposer(entry: HTMLElement, composer: HTMLElement): void {
	if (effectsReduced()) return;
	const from = composer.getBoundingClientRect();
	const to = entry.getBoundingClientRect();
	const distance = to.top - from.bottom;
	if (distance <= 0) return;

	const x = from.left + from.width / 2 - (to.left + to.width / 2);
	entry.animate(
		[
			{
				zIndex: 6,
				opacity: 0,
				transform: `translate(${x}px, ${from.top - to.top}px) scale(0.6)`,
				transformOrigin: '50% 0'
			},
			{ opacity: 1, offset: 0.25 },
			{ zIndex: 6, opacity: 1, transform: 'none', transformOrigin: '50% 0' }
		],
		{ duration: DURATION.flight, easing: EASE.move }
	);

	const trail = document.createElement('span');
	trail.className = 'share-trail';
	trail.setAttribute('aria-hidden', 'true');
	trail.style.blockSize = `${distance}px`;
	composer.after(trail);
	const down = { transform: 'scaleY(1)' };
	trail
		.animate(
			[
				{ transform: 'scaleY(0)', transformOrigin: '50% 0' },
				{ ...down, transformOrigin: '50% 0', offset: 0.55 },
				{ ...down, transformOrigin: '50% 100%', offset: 0.55 },
				{ transform: 'scaleY(0)', transformOrigin: '50% 100%' }
			],
			{ duration: DURATION.flight + 160, easing: EASE.move }
		)
		.finished.catch(() => {})
		.finally(() => trail.remove());
}
