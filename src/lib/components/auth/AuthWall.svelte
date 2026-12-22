<!--
  The wall beside the sign-in form (izgah-ui-v6.md §8): tiles in the members' colours settle into
  place around a sample entry, once, in two seconds. Decorative.
-->
<script lang="ts">
	import Heart from '@lucide/svelte/icons/heart';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import { MOTIFS } from '#lib/feed/cini.ts';
	import { t } from '#lib/i18n/index.ts';

	const COLUMNS = 7;
	const ROWS = 7;

	/**
	 * The ring around the sample. Neighbours differ in colour and motif; the numbers are chosen, not
	 * random, so the server and the browser agree.
	 */
	const tiles = Array.from({ length: COLUMNS * ROWS }, (_, index) => ({
		row: Math.floor(index / COLUMNS),
		column: index % COLUMNS
	}))
		.filter(({ row, column }) => row % (ROWS - 1) === 0 || column % (COLUMNS - 1) === 0)
		.map(({ row, column }) => ({
			tone: ((row * 3 + column * 5) % 7) + 1,
			motif: MOTIFS[(row * 5 + column * 3) % MOTIFS.length],
			// Clockwise from the top left corner, so the frame closes like a lid.
			step:
				row === 0
					? column
					: column === COLUMNS - 1
						? 6 + row
						: row === ROWS - 1
							? 18 - column
							: 24 - row
		}));
</script>

<div class="wall" style:--columns={COLUMNS} aria-hidden="true">
	{#each tiles as tile, index (index)}
		<span
			class="cini tile"
			data-motif={tile.motif}
			style:--tint="var(--avatar-{tile.tone})"
			style:--step={tile.step}
		></span>
	{/each}

	<div class="sample tint-surface">
		<div class="cini cover" data-motif="petal"><span class="plate">W</span></div>
		<div class="text">
			<p class="site">web.dev</p>
			<p class="title">{t('auth.previewTitle')}</p>
			<p class="foot">
				<span class="face">ZD</span>
				<span class="author">Zeynep Demir</span>
				<span class="count"><MessageCircle class="size-3.5" />3</span>
				<span class="count"><Heart class="size-3.5" />5</span>
			</p>
		</div>
	</div>
</div>

<style>
	.wall {
		--gap: 6px;
		display: grid;
		grid-template-columns: repeat(var(--columns), minmax(0, 1fr));
		gap: var(--gap);
		/* Square, and never taller than the window leaves room for. */
		inline-size: min(100%, 100dvh - 21rem);
	}

	.tile {
		aspect-ratio: 1;
		border-radius: 12px;
		animation: settle 700ms var(--ease-out) backwards;
		animation-delay: calc(250ms + var(--step) * 45ms);
	}

	.sample {
		--tint: var(--avatar-1);
		grid-area: 2 / 2 / span 5 / span 5;
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		z-index: 1;
		padding: 8px;
		background: var(--tint-ground);
		border: 1px solid var(--tint-line);
		border-radius: var(--radius-2xl);
		box-shadow:
			0 0 0 var(--gap) var(--sidebar),
			var(--elevation-lg);
		animation: settle 700ms var(--ease-out) backwards;
	}

	.cover {
		display: grid;
		place-items: center;
		border-radius: calc(var(--radius-2xl) - 8px);
	}

	.plate {
		display: grid;
		place-items: center;
		inline-size: 56px;
		block-size: 56px;
		font-size: 26px;
		font-weight: 650;
		color: var(--foreground);
		background: var(--card);
		border-radius: 16px;
		box-shadow: var(--elevation-md);
	}

	.text {
		display: grid;
		gap: 6px;
		padding: 14px 8px 8px;
	}

	.text p {
		margin: 0;
	}

	.site {
		font: var(--type-meta);
		color: var(--muted-foreground);
	}

	.title {
		font-size: 17px;
		font-weight: 600;
		line-height: 1.3;
		letter-spacing: -0.015em;
		text-wrap: balance;
	}

	.foot {
		display: flex;
		align-items: center;
		gap: 8px;
		font: var(--type-meta);
		color: var(--muted-foreground);
	}

	.face {
		display: grid;
		place-items: center;
		inline-size: 24px;
		block-size: 24px;
		font-size: 10px;
		font-weight: 600;
		color: var(--avatar-foreground);
		background: var(--avatar-3);
		border-radius: 50%;
	}

	.author {
		flex: 1;
		color: var(--foreground);
	}

	.count {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}

	@keyframes settle {
		from {
			opacity: 0;
			transform: translateY(-28px) scale(0.86);
		}
	}
</style>
