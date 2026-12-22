<!-- An HTTP status as three tiles with a figure on each (izgah-ui-v6.md §8). -->
<script lang="ts">
	import { MOTIFS } from '#lib/feed/cini.ts';

	let { status }: { status: number } = $props();

	const digits = $derived([...String(status)]);
</script>

<p class="status">
	<span class="sr-only">{status}</span>
	{#each digits as digit, index (index)}
		<span
			class="cini"
			data-motif={MOTIFS[(Number(digit) + index * 3) % MOTIFS.length]}
			style:--tint="var(--avatar-{((Number(digit) + index * 2) % 7) + 1})"
			style:--i={index}
			aria-hidden="true"
		>
			<span class="plate">{digit}</span>
		</span>
	{/each}
</p>

<style>
	.status {
		display: flex;
		gap: 8px;
		margin: 0;
	}

	.cini {
		display: grid;
		place-items: center;
		inline-size: clamp(76px, 22vw, 112px);
		aspect-ratio: 1;
		border-radius: 20px;
		animation: settle 520ms var(--ease-out) backwards;
		animation-delay: calc(var(--i) * 80ms);
	}

	.plate {
		display: grid;
		place-items: center;
		inline-size: 58%;
		aspect-ratio: 1;
		font-size: clamp(28px, 8vw, 40px);
		font-weight: 650;
		font-variant-numeric: tabular-nums;
		line-height: 1;
		color: var(--foreground);
		background: var(--card);
		border-radius: 14px;
		box-shadow: var(--elevation-md);
	}

	@keyframes settle {
		from {
			opacity: 0;
			transform: translateY(-24px) rotate(-6deg);
		}
	}
</style>
