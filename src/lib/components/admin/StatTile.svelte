<!-- One figure with its name and a note: the tiles above the admin screens (izgah-ui-v6.md §8). -->
<script lang="ts">
	import type { Component } from 'svelte';
	import { formatNumber } from '#lib/i18n/index.ts';

	interface Props {
		label: string;
		value: number;
		note?: string;
		icon: Component<{ class?: string }>;
		/** Asks for attention, in words (the note) as well as in colour. */
		alert?: boolean;
	}

	let { label, value, note, icon: Icon, alert = false }: Props = $props();
</script>

<article class="stat-tile" class:is-alert={alert}>
	<span class="stat-icon" aria-hidden="true"><Icon class="size-4" /></span>
	<h2>{label}</h2>
	<p class="stat-value">{formatNumber(value)}</p>
	{#if note}<p class="stat-note">{note}</p>{/if}
</article>

<style>
	.stat-tile {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		column-gap: 8px;
		align-content: start;
		min-inline-size: 0;
		padding: 16px 18px;
		background: var(--card);
		border: 1px solid var(--hairline);
		border-radius: var(--radius-2xl);
		box-shadow: var(--elevation-sm);
	}

	.stat-icon {
		display: grid;
		grid-area: 1 / 2 / span 2;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		color: var(--muted-foreground);
		background: var(--muted);
		border-radius: 9px;
	}

	h2 {
		font-size: 13px;
		font-weight: 500;
		color: var(--muted-foreground);
	}

	.stat-value {
		margin: 4px 0 0;
		font-size: 34px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		line-height: 1.1;
		letter-spacing: -0.04em;
	}

	.stat-note {
		grid-column: 1 / -1;
		margin: 4px 0 0;
		font: var(--type-hint);
		color: var(--muted-foreground);
	}

	.is-alert .stat-icon,
	.is-alert .stat-note {
		color: var(--destructive);
	}
</style>
