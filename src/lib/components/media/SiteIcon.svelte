<!--
  Site icon (izgah-ui-v6.md §2.3): the stored icon, or a letter tile when there is none or it fails
  to load. One implementation for link cards, the resource page and picks.
-->
<script lang="ts">
	import { watchImageError } from '#lib/client/image-error.ts';
	import { cn } from '#lib/utils.ts';

	interface Props {
		domain: string;
		assetKey: string | null;
		/** Rendered size in CSS pixels; stored icons are at most 64 px. */
		size?: 16 | 20 | 24 | 32;
		/** The icon's own colour, once the media pipeline stores it; the tile is neutral without. */
		tone?: string | null;
		class?: string;
	}

	let { domain, assetKey, size = 16, tone = null, class: className }: Props = $props();

	let failed = $state(false);
	let iconEl = $state<HTMLImageElement | null>(null);

	$effect.pre(() => {
		void assetKey;
		failed = false;
	});

	$effect(() => {
		const img = iconEl;
		if (!img) {
			return;
		}
		return watchImageError(img, () => {
			failed = true;
		});
	});

	const initial = $derived((domain.replace(/^www\./, '')[0] ?? '?').toLocaleUpperCase('tr'));
</script>

{#if assetKey && !failed}
	<img
		bind:this={iconEl}
		class={cn('site-icon', className)}
		style:--site-icon-size="{size}px"
		src={`/media/thumbnails/${encodeURIComponent(assetKey)}`}
		alt=""
		width={size}
		height={size}
		loading="lazy"
		decoding="async"
	/>
{:else}
	<span
		class={cn('site-icon site-icon-tile', className)}
		style:--site-icon-size="{size}px"
		style:--site-tone={tone ?? undefined}
		data-toned={tone ? '' : undefined}
		aria-hidden="true"
	>
		{initial}
	</span>
{/if}

<style>
	.site-icon {
		flex: none;
		inline-size: var(--site-icon-size);
		block-size: var(--site-icon-size);
		border-radius: calc(var(--site-icon-size) / 4);
		background: var(--muted);
		object-fit: contain;
	}

	/* Many icons are dark marks on nothing: in the dark theme they stand on a light plate. */
	img.site-icon {
		background: light-dark(var(--muted), var(--foreground));
	}

	.site-icon-tile {
		display: grid;
		place-items: center;
		font-size: calc(var(--site-icon-size) * 0.5625);
		font-weight: 600;
		line-height: 1;
		color: var(--muted-foreground);
	}

	/* With a stored colour the tile takes the icon's tone, as Chromium's fallback tiles do. */
	.site-icon-tile[data-toned] {
		background: color-mix(in oklab, var(--site-tone) 16%, var(--card));
		color: color-mix(in oklab, var(--site-tone) 70%, var(--foreground));
	}
</style>
