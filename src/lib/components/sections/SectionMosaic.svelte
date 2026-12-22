<!--
  The newest pictures of a section, spread like a hand of cards (izgah-ui-v6.md §8). The newest lies
  open; a fine pointer over the others opens them while the rest close up. Only `translate` changes:
  every picture always has its full size and the next one covers what does not show. Decorative, the
  card around it is one link.

  Adapted from educlopez/smoothui packages/smoothui/components/hover-expand (MIT, © 2024 Eduardo
  Calvo), which grows a flex item; found via https://21st.dev/@educalvolpz/components/hover-expand
-->
<script lang="ts">
	import LinkCover from '#lib/components/media/LinkCover.svelte';
	import { linkTint } from '#lib/feed/tint.ts';
	import type { FeedResource } from '#lib/types/feed.ts';

	interface Props {
		covers: FeedResource[];
		/** Loads at once: the first row of the page. */
		eager?: boolean;
	}

	let { covers, eager = false }: Props = $props();
</script>

<div class="mosaic" style:--n={covers.length} aria-hidden="true">
	{#each covers as cover, index (cover.id)}
		<div class="tile" style:--j={index} style:--tint={linkTint(cover)}>
			<LinkCover resource={cover} ratio="auto" sizes="(min-width: 640px) 260px, 60vw" {eager} />
		</div>
	{/each}
</div>

<style>
	.mosaic {
		--open: 0;
		/* What shows of a closed picture, and the width of the open one. */
		--sliver: 14cqi;
		--full: calc(100cqi - (var(--n) - 1) * var(--sliver));
		--cover-radius: 0;
		--plate: 56px;

		position: relative;
		overflow: clip;
		block-size: 150px;
		container-type: inline-size;
		border-radius: var(--radius-lg);
	}

	.tile {
		/* 1 for the pictures after the open one, 0 up to it. */
		--after: clamp(0, var(--j) - var(--open), 1);

		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		display: grid;
		inline-size: var(--full);
		background: var(--card);
		translate: calc(var(--j) * var(--sliver) + var(--after) * (var(--full) - var(--sliver)));
	}

	/* A seam in the card's colour between the pictures. */
	.tile:not(:first-child) {
		box-shadow: -3px 0 0 var(--card);
	}

	.tile :global(.link-cover),
	.tile :global(.cover-ground) {
		block-size: 100%;
	}

	/* Opening is motion: without it the newest stays open. */
	@media (prefers-reduced-motion: no-preference) and (hover: hover) and (pointer: fine) {
		:global(:root:not([data-effects='reduced'])) .tile {
			transition: translate 340ms var(--ease-out);
		}

		:global(:root:not([data-effects='reduced'])) .mosaic:has(.tile:nth-child(2):hover) {
			--open: 1;
		}

		:global(:root:not([data-effects='reduced'])) .mosaic:has(.tile:nth-child(3):hover) {
			--open: 2;
		}

		:global(:root:not([data-effects='reduced'])) .mosaic:has(.tile:nth-child(4):hover) {
			--open: 3;
		}
	}

	@media (forced-colors: active) {
		.mosaic {
			border: 1px solid CanvasText;
		}
	}
</style>
