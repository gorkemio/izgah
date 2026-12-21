<!--
  Media frame (izgah-ui-v6.md §2.3): owns every stored image. It keeps a fixed aspect ratio, shows
  the placeholder colour (and the micro placeholder of a cover) until the image is decoded, draws a
  −1 px inner outline that survives forced colours, fades the image in over 240 ms only when it was
  not already decoded, and reports a failure so the caller can fall back.

  Adapted from ddoemonn/interior components/interior/blur-up-image.tsx (MIT, © 2026 ozzy): the
  reveal after `img.decode()`, no fade for a cached image, the placeholder scaled to 1.08 to hide
  its blurred edge. The source's blur-and-saturate "develop" became an opacity fade (v5 §7).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import { cn } from '#lib/utils.ts';

	interface Props {
		src: string;
		/** Empty for decorative images (the default); the title is usually next to them. */
		alt?: string;
		width: number;
		height: number;
		/** The frame's ratio when it differs from the image's, which then covers the frame. */
		ratio?: string;
		/** A CSS colour taken from the image, shown until it is decoded. */
		placeholder?: string | null;
		/** A micro placeholder (data URI) for cover-class images. */
		lqip?: string | null;
		loading?: 'lazy' | 'eager';
		fetchpriority?: 'high' | 'low' | 'auto';
		srcset?: string;
		sizes?: string;
		class?: string;
		imgClass?: string;
		style?: string;
		/** Shown in place of the image when it fails; without it the frame disappears. */
		fallback?: Snippet;
		onfail?: () => void;
	}

	let {
		src,
		alt = '',
		width,
		height,
		ratio,
		placeholder = null,
		lqip = null,
		loading = 'lazy',
		fetchpriority = 'auto',
		srcset,
		sizes,
		class: className,
		imgClass,
		style,
		fallback,
		onfail
	}: Props = $props();

	// The server renders the image as shown; after hydration an image that is not decoded yet
	// waits behind its placeholder and fades in.
	let status = $state<'shown' | 'loading' | 'failed'>('shown');
	let img = $state<HTMLImageElement | null>(null);

	// A new source gets a fresh chance, even after the previous one failed.
	$effect.pre(() => {
		void src;
		status = 'shown';
	});

	// Listeners rather than onload/onerror attributes, which the CSP blocks (see image-error.ts).
	$effect(() => {
		const el = img;
		void src;
		if (!el) {
			return;
		}
		let alive = true;
		const fail = () => {
			if (alive) {
				status = 'failed';
				onfail?.();
			}
		};
		const reveal = () => {
			if (alive) {
				status = 'shown';
			}
		};
		if (el.complete) {
			if (el.naturalWidth > 0) {
				status = 'shown';
			} else if (el.currentSrc) {
				fail();
			}
			return () => {
				alive = false;
			};
		}
		status = 'loading';
		const loaded = () => {
			// A decode error still leaves a loaded image, so it is shown rather than dropped.
			void el.decode().then(reveal, reveal);
		};
		el.addEventListener('load', loaded);
		el.addEventListener('error', fail);
		return () => {
			alive = false;
			el.removeEventListener('load', loaded);
			el.removeEventListener('error', fail);
		};
	});
</script>

{#if status === 'failed'}
	{@render fallback?.()}
{:else}
	<div
		class={cn('media-frame', className)}
		data-status={status}
		style:aspect-ratio={ratio ?? `${width} / ${height}`}
		style:--media-placeholder={placeholder ?? undefined}
		{style}
	>
		{#if lqip}
			<img class="media-lqip" src={lqip} alt="" aria-hidden="true" draggable="false" />
		{/if}
		<img
			bind:this={img}
			class={cn('media-img', imgClass)}
			{src}
			{srcset}
			{sizes}
			{alt}
			{width}
			{height}
			{loading}
			{fetchpriority}
			decoding="async"
		/>
	</div>
{/if}

<style>
	.media-frame {
		position: relative;
		overflow: hidden;
		background-color: var(--media-placeholder, var(--muted));
		/* An outline, not a ring, so the edge survives forced colours (izgah-ui-v6.md §2.3). */
		outline: 1px solid color-mix(in oklab, var(--foreground) 10%, transparent);
		outline-offset: -1px;
	}

	.media-img,
	.media-lqip {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
		object-fit: cover;
	}

	.media-lqip {
		filter: blur(12px);
		scale: 1.08;
	}

	.media-frame[data-status='loading'] .media-img {
		opacity: 0;
	}

	/* The fade is an effect: none under reduced motion, high contrast or forced colours (the
	   Reduced effect level zeroes every transition in base.css). */
	@media (prefers-reduced-motion: no-preference) and (not (prefers-contrast: more)) and (not (forced-colors: active)) {
		.media-img {
			transition: opacity var(--dur-pane) var(--ease-out);
		}
	}
</style>
