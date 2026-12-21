<script lang="ts">
	import MediaFrame from '#lib/components/media/MediaFrame.svelte';
	import { cn } from '#lib/utils.ts';

	/** A picked link's 16:10 thumbnail; it disappears when the image fails to load. */
	interface Props {
		assetKey: string | null;
		width: number | null;
		height: number | null;
		class?: string;
	}

	let { assetKey, width, height, class: className = 'w-28' }: Props = $props();
</script>

{#if assetKey}
	<MediaFrame
		class={cn('pick-thumb shrink-0 self-start rounded-md', className)}
		ratio="16 / 10"
		src={`/media/thumbnails/${encodeURIComponent(assetKey)}`}
		width={width ?? 1200}
		height={height ?? 630}
	/>
{/if}
