<script lang="ts">
	import { watchImageError } from '#lib/client/image-error.ts';
	import { cn } from '#lib/utils.ts';

	/** A picked link's 16:10 thumbnail; it disappears when the image fails to load. */
	interface Props {
		assetKey: string | null;
		width: number | null;
		height: number | null;
		class?: string;
	}

	let { assetKey, width, height, class: className = 'w-28' }: Props = $props();

	let failed = $state(false);
	let imgEl = $state<HTMLImageElement | null>(null);

	$effect(() => {
		const img = imgEl;
		if (!img) {
			return;
		}
		return watchImageError(img, () => {
			failed = true;
		});
	});
</script>

{#if assetKey && !failed}
	<div
		class={cn(
			'pick-thumb aspect-[16/10] shrink-0 self-start overflow-hidden rounded-md bg-muted ring-1 ring-hairline',
			className
		)}
	>
		<img
			class="size-full object-cover"
			src={`/media/thumbnails/${encodeURIComponent(assetKey)}`}
			alt=""
			width={width ?? 1200}
			height={height ?? 630}
			loading="lazy"
			decoding="async"
			bind:this={imgEl}
		/>
	</div>
{/if}
