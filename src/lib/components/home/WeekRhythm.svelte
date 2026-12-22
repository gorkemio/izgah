<!--
  The last seven days as stacks of tiles, one per link in its own colour and motif (izgah-ui-v6.md
  §18.2). A day that is on the page leads to its heading in the feed. The line above the stacks names
  the day under the pointer or the focus, and the whole week otherwise.

  Column targets and the day readout adapted from xevrion/ui-lab src/lab/components/bar-chart.tsx (MIT,
  © 2026 Yash Bavadiya); found via https://21st.dev/@xevrion/components/xevrion-bar-chart
-->
<script lang="ts">
	import { dayLabel, weekdayShort } from '#lib/format/date.ts';
	import { t } from '#lib/i18n/index.ts';
	import { effectsReduced, motionFly } from '#lib/motion/index.ts';
	import type { WeekDay } from '#lib/types/summary.ts';

	interface Props {
		week: WeekDay[];
		todayKey: string;
		/** The id of a day's heading in the feed, or null when the day is not on the page. */
		dayTarget: (key: string) => string | null;
	}

	let { week, todayKey, dayTarget }: Props = $props();

	let pointed = $state<string | null>(null);
	const total = $derived(week.reduce((sum, day) => sum + day.count, 0));
	const shown = $derived(week.find((day) => day.key === pointed));

	function goToDay(event: MouseEvent, id: string): void {
		const heading = document.getElementById(id);
		if (!heading || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
		event.preventDefault();
		// The heading is sticky, so its section gives the place to scroll to.
		(heading.closest('section') ?? heading).scrollIntoView({
			block: 'start',
			behavior: effectsReduced() ? 'auto' : 'smooth'
		});
		heading.focus({ preventScroll: true });
	}
</script>

{#snippet stack(day: WeekDay, column: number)}
	<span class="week-stack" class:is-tight={day.links.length > 12}>
		{#each day.links as link, level (link.id)}
			<span
				class="cini week-tile"
				data-motif={link.motif}
				style:--tint={link.tint}
				style:--i={column * 2 + level}
				in:motionFly={{ y: -24, duration: 420 }}
			></span>
		{/each}
	</span>
	<span class="week-day" aria-hidden="true">{weekdayShort(day.key)}</span>
{/snippet}

<div class="week">
	<h2>{t('home.week')}</h2>
	<p class="week-readout">
		<span class="week-number">{shown ? shown.count : total}</span>
		<span>
			{t('home.linksUnit', { count: shown ? shown.count : total })}
			{#if shown}· {dayLabel(shown.key, todayKey)}{/if}
		</span>
	</p>
	<ol class="week-days" role="list" onpointerleave={() => (pointed = null)}>
		{#each week as day, column (day.key)}
			{@const target = day.count > 0 ? dayTarget(day.key) : null}
			{@const label = `${dayLabel(day.key, todayKey)}: ${t('feed.dayCount', { count: day.count })}`}
			<li class:is-today={day.key === todayKey} onpointerenter={() => (pointed = day.key)}>
				{#if target}
					<a
						href="#{target}"
						aria-label={label}
						onclick={(event) => goToDay(event, target)}
						onfocus={() => (pointed = day.key)}
						onblur={() => (pointed = null)}
					>
						{@render stack(day, column)}
					</a>
				{:else}
					<div class="week-column">
						<span class="sr-only">{label}</span>
						{@render stack(day, column)}
					</div>
				{/if}
			</li>
		{/each}
	</ol>
</div>

<style>
	.week {
		display: grid;
		grid-template-rows: auto auto minmax(0, 1fr);
		min-inline-size: 0;
		padding: 14px 10px 10px;
		background: var(--card);
		border: 1px solid var(--hairline);
		border-radius: var(--radius-2xl);
		box-shadow: var(--elevation-sm);
	}

	h2 {
		padding-inline: 6px;
		font-size: 13px;
		font-weight: 600;
		letter-spacing: -0.005em;
	}

	.week-readout {
		display: grid;
		padding: 10px 6px 0;
		font-size: 12.5px;
		color: var(--muted-foreground);
	}

	.week-number {
		font-size: 38px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		line-height: 1.05;
		letter-spacing: -0.045em;
		color: var(--foreground);
	}

	.week-days {
		display: grid;
		grid-template-columns: repeat(7, minmax(0, 1fr));
		min-block-size: 132px;
		margin: 10px 0 0;
		padding: 0;
		list-style: none;
	}

	.week-days li {
		display: grid;
		min-block-size: 0;
	}

	.week-days a,
	.week-column {
		display: grid;
		grid-template-rows: minmax(0, 1fr) auto;
		gap: 7px;
		padding: 6px 2px 5px;
		color: var(--muted-foreground);
		text-decoration: none;
		border-radius: var(--radius-md);
	}

	.week-days a:hover {
		color: var(--foreground);
		background: var(--accent);
	}

	/* Tiles stack from the bottom and get thinner once they no longer fit. */
	.week-stack {
		display: flex;
		flex-direction: column-reverse;
		align-items: center;
		gap: 3px;
		min-block-size: 0;
		border-block-end: 1px solid var(--hairline);
		padding-block-end: 3px;
	}

	.week-stack.is-tight {
		gap: 1px;
	}

	.week-tile {
		--cini-size: 24px;
		display: block;
		flex: 0 1 24px;
		inline-size: 100%;
		max-inline-size: 48px;
		min-block-size: 2px;
		border-radius: 5px;
	}

	.is-tight .week-tile {
		border-radius: 2px;
	}

	.week-day {
		font-size: 11.5px;
		line-height: 1;
		text-align: center;
	}

	.is-today .week-day {
		font-weight: 650;
		color: var(--primary);
	}

	/* Narrow: the number stands beside the heading. */
	@container feed (width < 640px) {
		.week {
			grid-template-columns: auto auto;
			grid-template-rows: auto minmax(0, 1fr);
			justify-content: space-between;
			row-gap: 0;
		}

		.week-readout {
			display: flex;
			align-items: baseline;
			gap: 5px;
			padding-block-start: 0;
		}

		.week-number {
			font-size: 15px;
			letter-spacing: -0.02em;
		}

		.week-days {
			grid-column: 1 / -1;
			min-block-size: 124px;
			margin-block-start: 4px;
		}

		.week-tile {
			--cini-size: 20px;
			flex-basis: 20px;
			max-inline-size: 40px;
		}
	}

	@media (forced-colors: active) {
		.week-tile {
			border: 1px solid CanvasText;
		}
	}

	/* First load only: the week builds up, day by day. */
	@media (prefers-reduced-motion: no-preference) {
		:global(:root:not([data-entered], [data-effects='reduced'])) .week-tile {
			animation: week-land 320ms var(--ease-out) calc(60ms + min(var(--i), 18) * 18ms) backwards;
		}
	}

	@keyframes week-land {
		from {
			opacity: 0;
			transform: translateY(-20px);
		}
	}
</style>
