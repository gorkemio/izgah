<script lang="ts">
	import { EmptyState } from '#lib/components/ui/empty/index.ts';
	import FolderOpen from '@lucide/svelte/icons/folder-open';
	import Layers from '@lucide/svelte/icons/layers';
	import Link2 from '@lucide/svelte/icons/link-2';
	import Users from '@lucide/svelte/icons/users';
	import DayChart from '#lib/components/admin/DayChart.svelte';
	import StatTile from '#lib/components/admin/StatTile.svelte';
	import SectionMark from '#lib/components/sections/SectionMark.svelte';
	import { sectionTone } from '#lib/format/avatar.ts';
	import { cssText, formatNumber, t } from '#lib/i18n/index.ts';
	import { pageTitle } from '#lib/instance.ts';
	import { formatWhen } from '#lib/format/date.ts';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function formatPercent(ratio: number): string {
		return formatNumber(ratio, { style: 'percent', maximumFractionDigits: 1 });
	}

	const totals = $derived(data.metrics.totals);
	const shareDays = $derived(
		data.metrics.daily.map((day) => ({
			key: day.key,
			value: day.shares,
			detail: day.apiShares > 0 ? t('metrics.fromExtension', { count: day.apiShares }) : undefined
		}))
	);
	const searchDays = $derived(
		data.metrics.daily.map((day) => ({
			key: day.key,
			value: day.searches,
			detail:
				day.emptySearches > 0
					? t('metrics.withoutResults', { count: day.emptySearches })
					: undefined
		}))
	);
	const busiest = $derived(
		Math.max(1, ...data.metrics.sectionUsage.map((section) => section.sharesLast30Days))
	);
</script>

<svelte:head>
	<title>{pageTitle(t('metrics.title'))}</title>
</svelte:head>

<div class="admin-page">
	<header class="page-header">
		<h1 tabindex="-1">{t('metrics.heading')}</h1>
		<p class="page-lead">
			{t('metrics.lead')}
			<time datetime={data.metrics.generatedAt}>{formatWhen(data.metrics.generatedAt)}</time>.
		</p>
	</header>

	<section class="stat-tiles" aria-label={t('metrics.totals')}>
		<StatTile
			icon={Users}
			label={t('metrics.activeMembers')}
			value={totals.activeUsers}
			note={t('metrics.deactivated', { count: totals.disabledUsers })}
		/>
		<StatTile
			icon={Link2}
			label={t('metrics.activeShares')}
			value={totals.activeShares}
			note={t('metrics.unassigned', { count: totals.unassignedActiveShares })}
		/>
		<StatTile
			icon={Layers}
			label={t('metrics.resources')}
			value={totals.canonicalResources}
			note={t('metrics.failedJobs', { count: totals.deadUnfurlJobs })}
			alert={totals.deadUnfurlJobs > 0}
		/>
	</section>

	<div class="charts">
		<DayChart
			id="daily-shares"
			title={t('metrics.sharesPerDay')}
			days={shareDays}
			todayKey={data.todayKey}
			unit={(count) => t('home.linksUnit', { count })}
			period={t('table.last30')}
		/>
		<DayChart
			id="daily-searches"
			title={t('metrics.searchesPerDay')}
			days={searchDays}
			todayKey={data.todayKey}
			unit={(count) => t('metrics.searchesUnit', { count })}
			period={t('table.last30')}
		/>
	</div>

	<section class="table-card" aria-labelledby="section-usage-heading">
		<div class="table-toolbar">
			<h2 id="section-usage-heading">{t('metrics.bySection')}</h2>
		</div>

		{#if data.metrics.sectionUsage.length === 0}
			<EmptyState size="sm" inset icon={FolderOpen} title={t('share.noSections')} />
		{:else}
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div tabindex="0" role="region" aria-labelledby="section-usage-heading" class="table-wrapper">
				<table
					class="data-table responsive-sections-stats-table"
					style:--label-2={cssText(t('table.last30'))}
					style:--label-3={cssText(t('table.totalActiveShares'))}
				>
					<caption class="visually-hidden">{t('metrics.sectionCaption')}</caption>
					<thead>
						<tr>
							<th scope="col">{t('sectionsAdmin.colSection')}</th>
							<th scope="col">{t('table.last30')}</th>
							<th scope="col" class="num-col">{t('table.totalActiveShares')}</th>
						</tr>
					</thead>
					<tbody>
						{#each data.metrics.sectionUsage as stat (stat.id)}
							<tr>
								<th scope="row">
									<a href="/sections/{stat.slug}" class="section-link">
										<SectionMark section={stat} size={24} />
										{stat.name}
									</a>
								</th>
								<td class="usage-cell">
									<span class="usage">
										<span class="usage-number">{formatNumber(stat.sharesLast30Days)}</span>
										<span class="usage-track" aria-hidden="true">
											<span
												class="usage-bar tint-surface"
												style:--tint="var(--avatar-{sectionTone(stat)})"
												style:inline-size="{(stat.sharesLast30Days / busiest) * 100}%"
											></span>
										</span>
									</span>
								</td>
								<td class="num-col">{stat.totalShares}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>

	<section class="table-card" aria-labelledby="rolling-windows-heading">
		<div class="table-toolbar">
			<h2 id="rolling-windows-heading">{t('metrics.rolling')}</h2>
		</div>

		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div tabindex="0" role="region" aria-labelledby="rolling-windows-heading" class="table-wrapper">
			<table
				class="data-table responsive-metrics-table"
				style:--label-2={cssText(t('table.last7'))}
				style:--label-3={cssText(t('table.last30'))}
			>
				<caption class="visually-hidden">{t('metrics.rollingCaption')}</caption>
				<thead>
					<tr>
						<th scope="col">{t('metrics.metric')}</th>
						<th scope="col" class="num-col">{t('table.last7')}</th>
						<th scope="col" class="num-col">{t('table.last30')}</th>
					</tr>
				</thead>
				<tbody>
					<tr>
						<th scope="row">{t('metrics.sharers')}</th>
						<td class="num-col">
							{data.metrics.windows.days7.activeSharingUsers} / {data.metrics.windows.days7
								.totalActiveUsers}
						</td>
						<td class="num-col">
							{data.metrics.windows.days30.activeSharingUsers} / {data.metrics.windows.days30
								.totalActiveUsers}
						</td>
					</tr>
					<tr>
						<th scope="row">{t('metrics.searchers')}</th>
						<td class="num-col">
							{data.metrics.windows.days7.activeSearchingUsers} / {data.metrics.windows.days7
								.totalActiveUsers}
						</td>
						<td class="num-col">
							{data.metrics.windows.days30.activeSearchingUsers} / {data.metrics.windows.days30
								.totalActiveUsers}
						</td>
					</tr>
					<tr>
						<th scope="row">{t('metrics.combined')}</th>
						<td class="num-col">
							{data.metrics.windows.days7.activeUnionUsers} / {data.metrics.windows.days7
								.totalActiveUsers}
						</td>
						<td class="num-col">
							{data.metrics.windows.days30.activeUnionUsers} / {data.metrics.windows.days30
								.totalActiveUsers}
						</td>
					</tr>
					<tr>
						<th scope="row">{t('metrics.totalShares')}</th>
						<td class="num-col">{data.metrics.windows.days7.totalShares}</td>
						<td class="num-col">{data.metrics.windows.days30.totalShares}</td>
					</tr>
					<tr>
						<th scope="row">{t('metrics.webShares')}</th>
						<td class="num-col">
							{data.metrics.windows.days7.webShares}
							({formatPercent(data.metrics.windows.days7.webShareRatio)})
						</td>
						<td class="num-col">
							{data.metrics.windows.days30.webShares}
							({formatPercent(data.metrics.windows.days30.webShareRatio)})
						</td>
					</tr>
					<tr>
						<th scope="row">{t('metrics.apiShares')}</th>
						<td class="num-col">
							{data.metrics.windows.days7.apiShares}
							({formatPercent(data.metrics.windows.days7.apiShareRatio)})
						</td>
						<td class="num-col">
							{data.metrics.windows.days30.apiShares}
							({formatPercent(data.metrics.windows.days30.apiShareRatio)})
						</td>
					</tr>
					<tr>
						<th scope="row">{t('metrics.totalSearches')}</th>
						<td class="num-col">{data.metrics.windows.days7.totalSearches}</td>
						<td class="num-col">{data.metrics.windows.days30.totalSearches}</td>
					</tr>
					<tr>
						<th scope="row">{t('metrics.zeroRate')}</th>
						<td class="num-col">
							{data.metrics.windows.days7.zeroResultSearches}
							({formatPercent(data.metrics.windows.days7.zeroResultSearchRate)})
						</td>
						<td class="num-col">
							{data.metrics.windows.days30.zeroResultSearches}
							({formatPercent(data.metrics.windows.days30.zeroResultSearchRate)})
						</td>
					</tr>
				</tbody>
			</table>
		</div>
	</section>
</div>

<style>
	.page-lead time {
		font: var(--type-meta);
		font-variant-numeric: tabular-nums;
	}

	.charts {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 22rem), 1fr));
		gap: var(--space-3);
	}

	.data-table {
		--table-label-width: 9.5rem;
	}

	.data-table tbody th {
		font: var(--type-ui);
		font-weight: 600;
	}

	.data-table tbody td.num-col {
		font: var(--type-meta);
		font-variant-numeric: tabular-nums;
	}

	.section-link {
		display: inline-flex;
		align-items: center;
		gap: 10px;
		color: inherit;
		text-decoration: none;
	}

	.section-link:hover {
		text-decoration: underline;
	}

	.usage {
		display: grid;
		grid-template-columns: 2.5rem minmax(0, 1fr);
		align-items: center;
		min-inline-size: 10rem;
	}

	.usage-number {
		font: var(--type-meta);
		font-variant-numeric: tabular-nums;
	}

	/* Bars start from one line; the longest is the busiest section. */
	.usage-track {
		border-inline-start: 1px solid var(--border);
	}

	.usage-bar {
		display: block;
		block-size: 12px;
		background: var(--tint-mark);
		border-radius: 0 4px 4px 0;
		transform-origin: left;
		animation: grow 480ms var(--ease) backwards;
	}

	@keyframes grow {
		from {
			transform: scaleX(0);
		}
	}

	@media (forced-colors: active) {
		.usage-bar {
			background: CanvasText;
		}
	}
</style>
