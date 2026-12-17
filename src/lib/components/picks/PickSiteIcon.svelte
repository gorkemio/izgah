<script lang="ts">
	import { watchImageError } from '#lib/client/image-error.ts';

	/** The site icon beside a picked link, or a letter tile when there is none (izgah-ui-v5.md §3.6). */
	interface Props {
		domain: string;
		assetKey: string | null;
	}

	let { domain, assetKey }: Props = $props();

	let failed = $state(false);
	let iconEl = $state<HTMLImageElement | null>(null);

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
		class="size-4 shrink-0 rounded-[4px] bg-muted object-contain"
		src={`/media/thumbnails/${encodeURIComponent(assetKey)}`}
		alt=""
		width="16"
		height="16"
		loading="lazy"
		decoding="async"
		bind:this={iconEl}
	/>
{:else}
	<span
		class="grid size-4 shrink-0 place-items-center rounded-[4px] bg-muted text-[9px] font-semibold text-muted-foreground uppercase"
		aria-hidden="true"
	>
		{initial}
	</span>
{/if}
