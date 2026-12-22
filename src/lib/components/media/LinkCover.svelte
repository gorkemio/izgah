<!--
  A link's picture (izgah-ui-v6.md §18.3): its cover or poster, or a wall of tiles in its colour with
  the site's icon or the repository owner's avatar on a plate. The caller sets `--tint`, the size and
  the radius (`--cover-radius`). The plate and the play mark stand a little in front of the picture,
  which only shows when the cover tilts.
-->
<script lang="ts">
	import Play from '@lucide/svelte/icons/play';
	import { linkMotif } from '#lib/feed/cini.ts';
	import { pictureSource } from '#lib/feed/picture.ts';
	import { formatDuration } from '#lib/format/title.ts';
	import type { FeedResource } from '#lib/types/feed.ts';
	import { cn } from '#lib/utils.ts';
	import MediaFrame from './MediaFrame.svelte';

	interface Props {
		resource: FeedResource;
		/** Frame ratio; the default is the picture's own shape. */
		ratio?: string;
		/** `sizes` of the picture. */
		sizes?: string;
		/** Loads at once: the first picture of the page. */
		eager?: boolean;
		/** Small covers in lists have no play mark, length or plate. */
		small?: boolean;
		class?: string;
		imgClass?: string;
	}

	let {
		resource,
		ratio,
		sizes,
		eager = false,
		small = false,
		class: className,
		imgClass
	}: Props = $props();

	const kind = $derived(resource.media.kind);
	const picture = $derived(kind === 'repo' ? null : pictureSource(resource));
	const shown = $derived(
		picture && (kind === 'cover' || kind === 'video' || kind === 'thumb') ? picture : null
	);
	const shape = $derived(ratio ?? (kind === 'cover' ? '1200 / 630' : '16 / 9'));
	const icon = $derived(kind === 'repo' ? (resource.owner ?? resource.site) : resource.site);
	const initial = $derived((resource.domain[0] ?? '?').toLocaleUpperCase('en'));
	const length = $derived(kind === 'video' ? resource.providerMeta?.durationSeconds : undefined);
</script>

{#snippet tiles()}
	<div class="cini cover-ground" data-motif={linkMotif(resource)} style:aspect-ratio={shape}></div>
	<span class="cover-plate" class:is-avatar={kind === 'repo' && resource.owner}>
		{#if icon.iconKey}
			<img
				src="/media/thumbnails/{encodeURIComponent(icon.iconKey)}"
				alt=""
				width={icon.iconPx ?? 64}
				height={icon.iconPx ?? 64}
				loading="lazy"
				decoding="async"
			/>
		{:else}
			{initial}
		{/if}
	</span>
{/snippet}

<div class={cn('link-cover', className)} data-kind={kind} class:is-small={small}>
	{#if shown}
		<MediaFrame
			class="cover-ground"
			{imgClass}
			ratio={shape}
			{...shown}
			sizes={shown.srcset ? sizes : undefined}
			alt=""
			placeholder={kind === 'thumb' ? null : resource.media.placeholder}
			lqip={kind === 'cover' ? resource.media.lqip : null}
			loading={eager ? 'eager' : 'lazy'}
			fetchpriority={eager ? 'high' : 'auto'}
			fallback={tiles}
		/>
		{#if kind === 'video' && !small}
			<span class="cover-play"><Play aria-hidden="true" /></span>
			{#if length}<span class="cover-length">{formatDuration(length)}</span>{/if}
		{/if}
	{:else}
		{@render tiles()}
	{/if}
</div>

<style>
	.link-cover {
		position: relative;
		display: grid;
		transform-style: preserve-3d;
	}

	.link-cover :global(.cover-ground) {
		inline-size: 100%;
		border-radius: var(--cover-radius, var(--radius-lg));
	}

	/* A small or tall picture is shown whole, on a pale ground of its own colour. */
	.link-cover[data-kind='thumb'] :global(.media-frame) {
		background-color: light-dark(
			oklch(from var(--tint, var(--tint-neutral)) 0.92 calc(c * 0.35) h),
			oklch(from var(--tint, var(--tint-neutral)) 0.3 calc(c * 0.5) h)
		);
	}

	.link-cover[data-kind='thumb']:not(.is-small) :global(.media-img) {
		object-fit: contain;
	}

	.cover-plate,
	.cover-play {
		position: absolute;
		inset: 0;
		display: grid;
		place-items: center;
		margin: auto;
		translate: 0 0 28px;
		box-shadow: var(--elevation-lg);
	}

	.cover-plate {
		inline-size: var(--plate, 76px);
		block-size: var(--plate, 76px);
		font-size: calc(var(--plate, 76px) * 0.42);
		font-weight: 600;
		line-height: 1;
		color: light-dark(
			oklch(from var(--tint, var(--tint-neutral)) 0.5 c h),
			oklch(from var(--tint, var(--tint-neutral)) 0.8 c h)
		);
		background: var(--card);
		border-radius: calc(var(--plate, 76px) * 0.26);
	}

	.cover-plate img {
		inline-size: 60%;
		block-size: 60%;
		object-fit: contain;
		border-radius: 6px;
	}

	/* An avatar is a picture of its own: it fills the plate. */
	.cover-plate.is-avatar img {
		inline-size: 100%;
		block-size: 100%;
		border-radius: inherit;
	}

	.cover-play {
		inline-size: 56px;
		block-size: 56px;
		color: var(--on-picture);
		background: color-mix(in oklab, var(--picture-chip) 78%, transparent);
		border-radius: 50%;
	}

	.cover-play :global(svg) {
		inline-size: 22px;
		block-size: 22px;
		margin-inline-start: 3px;
		fill: currentColor;
	}

	.cover-length {
		position: absolute;
		inset-block-end: 8px;
		inset-inline-end: 8px;
		padding: 2px 6px;
		font-size: 12px;
		font-weight: 500;
		font-variant-numeric: tabular-nums;
		color: var(--on-picture);
		background: var(--picture-chip);
		border-radius: 5px;
	}

	.is-small {
		--cini-size: 28px;
		--plate: 24px;
		--cover-radius: 6px;
	}

	.is-small .cover-plate {
		border-radius: 7px;
		box-shadow: var(--elevation-sm);
	}

	@media (forced-colors: active) {
		.cover-plate {
			border: 1px solid CanvasText;
		}
	}
</style>
