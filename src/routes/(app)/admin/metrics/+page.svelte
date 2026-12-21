<script lang="ts">
	import { EmptyState } from '#lib/components/ui/empty/index.ts';
	import FolderOpen from '@lucide/svelte/icons/folder-open';
	import { cssText, formatNumber, t } from '#lib/i18n/index.ts';
	import { pageTitle } from '#lib/instance.ts';
	import { formatWhen } from '#lib/format/date.ts';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	function formatPercent(ratio: number): string {
		return formatNumber(ratio, { style: 'percent', maximumFractionDigits: 1 });
	}

	const formatDate = formatWhen;
</script>

<svelte:head>
	<title>{pageTitle(t('metrics.title'))}</title>
</svelte:head>

<div class="admin-page">
	<header class="page-header">
		<h1 tabindex="-1">{t('metrics.heading')}</h1>
		<p class="page-lead">
			{t('metrics.lead')}
			<time datetime={data.metrics.generatedAt}>{formatDate(data.metrics.generatedAt)}</time>.
		</p>
	</header>

	<section class="kpi-strip" aria-label={t('metrics.totals')}>
		<article class="kpi-box">
			<h2>{t('metrics.activeMembers')}</h2>
			<div class="kpi-value-row">
				<p class="kpi-value">{data.metrics.totals.activeUsers}</p>
				<p class="kpi-sub">
					{t('metrics.deactivated', { count: data.metrics.totals.disabledUsers })}
				</p>
			</div>
		</article>
		<article class="kpi-box">
			<h2>{t('metrics.activeShares')}</h2>
			<div class="kpi-value-row">
				<p class="kpi-value">{data.metrics.totals.activeShares}</p>
				<p class="kpi-sub">
					{t('metrics.unassigned', { count: data.metrics.totals.unassignedActiveShares })}
				</p>
			</div>
		</article>
		<article class="kpi-box">
			<h2>{t('metrics.resources')}</h2>
			<div class="kpi-value-row">
				<p class="kpi-value">{data.metrics.totals.canonicalResources}</p>
				<p class="kpi-sub">
					{t('metrics.failedJobs', { count: data.metrics.totals.deadUnfurlJobs })}
				</p>
			</div>
		</article>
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
					style:--label-2={cssText(t('table.slug'))}
					style:--label-3={cssText(t('table.last30'))}
					style:--label-4={cssText(t('table.totalActiveShares'))}
				>
					<caption class="visually-hidden">{t('metrics.sectionCaption')}</caption>
					<thead>
						<tr>
							<th scope="col">{t('sectionsAdmin.colSection')}</th>
							<th scope="col">{t('table.slug')}</th>
							<th scope="col" class="num-col">{t('table.last30')}</th>
							<th scope="col" class="num-col">{t('table.totalActiveShares')}</th>
						</tr>
					</thead>
					<tbody>
						{#each data.metrics.sectionUsage as stat (stat.id)}
							<tr>
								<th scope="row">{stat.name}</th>
								<td><code class="slug-code">/{stat.slug}</code></td>
								<td class="num-col">{stat.sharesLast30Days}</td>
								<td class="num-col">{stat.totalShares}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>
</div>

<style>
	.admin-page {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}

	.page-lead time {
		font: var(--type-meta);
		font-variant-numeric: tabular-nums;
	}

	.table-card {
		overflow: hidden;
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: 12px;
		box-shadow: var(--elevation-sm);
	}

	.responsive-metrics-table {
		--table-label-width: 9.5rem;
	}

	.responsive-sections-stats-table {
		--table-label-width: 9.5rem;
	}

	.responsive-metrics-table tbody th,
	.responsive-sections-stats-table tbody th {
		font: var(--type-ui);
		font-weight: 600;
		color: var(--foreground);
	}

	.responsive-metrics-table tbody td.num-col,
	.responsive-sections-stats-table tbody td.num-col {
		font: var(--type-meta);
		font-variant-numeric: tabular-nums;
		color: var(--foreground);
	}

	.slug-code {
		font: var(--type-meta);
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
	}
</style>
