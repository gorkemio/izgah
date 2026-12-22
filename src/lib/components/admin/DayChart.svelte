<!--
  One number per day as columns (izgah-ui-v6.md §8). The line above the plot names the day under the
  pointer or the arrow keys, and the whole period otherwise. A single series, so it needs no legend.

  Column targets and the day readout adapted from xevrion/ui-lab src/lab/components/bar-chart.tsx (MIT,
  © 2026 Yash Bavadiya); found via https://21st.dev/@xevrion/components/xevrion-bar-chart
-->
<script lang="ts">
	import { dayLabel, formatDayKeyShort } from '#lib/format/date.ts';
	import { formatNumber, t } from '#lib/i18n/index.ts';

	interface Props {
		id: string;
		title: string;
		/** Every day of the period, oldest first, days without anything included. */
		days: { key: string; value: number; detail?: string }[];
		todayKey: string;
		/** The word after the number: "links", "searches". */
		unit: (count: number) => string;
		period: string;
	}

	let { id, title, days, todayKey, unit, period }: Props = $props();

	let pointed = $state<number | null>(null);
	let spoken = $state('');

	const total = $derived(days.reduce((sum, day) => sum + day.value, 0));
	const peak = $derived(
		days.reduce((best, day) => (day.value > best.value ? day : best), { key: '', value: 0 })
	);
	const shown = $derived(pointed === null ? null : days[pointed]);

	function sentence(day: { key: string; value: number; detail?: string }): string {
		const text = `${dayLabel(day.key, todayKey)}: ${formatNumber(day.value)} ${unit(day.value)}`;
		return day.detail ? `${text}, ${day.detail}` : text;
	}

	const summary = $derived(
		[
			`${title}. ${period}: ${formatNumber(total)} ${unit(total)}.`,
			peak.value > 0 ? t('chart.peak', { day: sentence(peak) }) : '',
			t('chart.keys')
		]
			.filter(Boolean)
			.join(' ')
	);

	function handleKeydown(event: KeyboardEvent): void {
		const last = days.length - 1;
		const from = pointed ?? last + (event.key === 'ArrowLeft' ? 1 : 0);
		const next = {
			ArrowLeft: Math.max(0, from - 1),
			ArrowRight: Math.min(last, from + 1),
			Home: 0,
			End: last
		}[event.key];
		if (next === undefined || event.metaKey || event.ctrlKey || event.altKey) return;
		event.preventDefault();
		pointed = next;
		spoken = sentence(days[next]);
	}

	/** The nearest column, so the gaps between columns answer as well. */
	function handlePointer(event: PointerEvent & { currentTarget: HTMLElement }): void {
		const box = event.currentTarget.getBoundingClientRect();
		const at = Math.floor(((event.clientX - box.left) / box.width) * days.length);
		pointed = Math.min(days.length - 1, Math.max(0, at));
	}
</script>

<div class="day-chart">
	<h2 {id}>{title}</h2>
	<p class="readout">
		<strong>{formatNumber(shown ? shown.value : total)}</strong>
		<span>
			{unit(shown ? shown.value : total)} · {shown ? dayLabel(shown.key, todayKey) : period}
			{#if shown?.detail}<span class="readout-detail">{shown.detail}</span>{/if}
		</span>
	</p>
	<!-- svelte-ignore a11y_no_noninteractive_tabindex, a11y_no_noninteractive_element_interactions -->
	<div
		class="plot"
		role="img"
		tabindex="0"
		aria-label={summary}
		style:--days={days.length}
		onkeydown={handleKeydown}
		onpointermove={handlePointer}
		onpointerleave={() => (pointed = null)}
		onblur={() => (pointed = null)}
	>
		{#if peak.value > 0}<span class="top">{formatNumber(peak.value)}</span>{/if}
		{#each days as day, index (day.key)}
			<span
				class="slot"
				class:is-on={pointed === index}
				class:is-off={pointed !== null && pointed !== index}
			>
				{#if day.value > 0}
					<span class="bar" style:block-size="{(day.value / peak.value) * 100}%" style:--i={index}
					></span>
				{/if}
			</span>
		{/each}
	</div>
	<p class="ends" aria-hidden="true">
		<span>{formatDayKeyShort(days[0]?.key ?? '')}</span>
		<span>{t('date.today')}</span>
	</p>
	<p class="sr-only" aria-live="polite">{spoken}</p>
</div>

<style>
	.day-chart {
		display: grid;
		align-content: start;
		min-inline-size: 0;
		padding: 16px 18px 14px;
		background: var(--card);
		border: 1px solid var(--hairline);
		border-radius: var(--radius-2xl);
		box-shadow: var(--elevation-sm);
	}

	h2 {
		font-size: 13px;
		font-weight: 600;
	}

	.readout {
		display: flex;
		align-items: baseline;
		gap: 8px;
		min-block-size: 44px;
		margin: 6px 0 14px;
		font: var(--type-hint);
		color: var(--muted-foreground);
	}

	.readout strong {
		font-size: 34px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		line-height: 1.1;
		letter-spacing: -0.04em;
		color: var(--foreground);
	}

	.readout-detail::before {
		content: '· ';
	}

	.plot {
		position: relative;
		display: grid;
		grid-template-columns: repeat(var(--days), minmax(0, 1fr));
		block-size: 128px;
		padding-block-start: 1px;
		border-block: 1px solid var(--hairline);
		border-radius: 2px;
		touch-action: pan-y;
	}

	.top {
		position: absolute;
		inset: 4px auto auto 0;
		font-size: 11px;
		font-variant-numeric: tabular-nums;
		line-height: 1;
		color: var(--muted-foreground);
	}

	.slot {
		display: grid;
		align-items: end;
		justify-items: center;
		min-inline-size: 0;
		padding-inline: 1px;
	}

	.slot.is-on {
		background: var(--accent);
	}

	.bar {
		inline-size: 100%;
		max-inline-size: 24px;
		min-block-size: 3px;
		background: var(--primary);
		border-radius: 4px 4px 0 0;
		transform-origin: bottom;
		transition: opacity var(--dur-fast) var(--ease);
		animation: rise 480ms var(--ease) backwards;
		animation-delay: calc(var(--i) * 10ms);
	}

	.is-off .bar {
		opacity: 0.45;
	}

	.ends {
		display: flex;
		justify-content: space-between;
		margin: 6px 0 0;
		font-size: 11.5px;
		color: var(--muted-foreground);
	}

	@keyframes rise {
		from {
			transform: scaleY(0);
		}
	}

	@media (forced-colors: active) {
		.bar {
			background: CanvasText;
		}
	}
</style>
