<script lang="ts">
	import { EmptyState } from '#lib/components/ui/empty/index.ts';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import { cssText, t } from '#lib/i18n/index.ts';
	import { pageTitle } from '#lib/instance.ts';
	import { formatDateTimeWithSeconds } from '#lib/format/date.ts';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const formatDate = formatDateTimeWithSeconds;

	function formatMetadata(meta: Record<string, unknown> | null): string {
		if (!meta || Object.keys(meta).length === 0) {
			return '—';
		}
		return JSON.stringify(meta);
	}

	function buildPageHref(cursor: string): string {
		const params = new URLSearchParams();
		if (data.selectedAction) {
			params.set('action', data.selectedAction);
		}
		params.set('cursor', cursor);
		return `/admin/audit?${params.toString()}`;
	}
</script>

<svelte:head>
	<title>{pageTitle(t('audit.title'))}</title>
</svelte:head>

<div class="admin-page">
	<header class="page-header">
		<h1 tabindex="-1">{t('audit.title')}</h1>
		<p class="page-lead">
			{t('audit.lead')}
		</p>
	</header>

	<section class="panel" aria-labelledby="audit-filter-heading">
		<h2 id="audit-filter-heading" class="visually-hidden">{t('audit.filterHeading')}</h2>
		<form method="GET" action="/admin/audit" class="filter-form">
			<div class="field">
				<label for="audit-action-filter">{t('audit.actionType')}</label>
				<select id="audit-action-filter" name="action" value={data.selectedAction ?? ''}>
					<option value="">{t('common.all')}</option>
					{#each data.availableActions as actionName (actionName)}
						<option value={actionName}>
							{data.actionLabels[actionName] ?? actionName} ({actionName})
						</option>
					{/each}
				</select>
			</div>
			<div class="filter-actions">
				<button type="submit" class="btn btn-primary">{t('audit.filter')}</button>
				{#if data.selectedAction || data.hasActiveCursor}
					<a href="/admin/audit" class="btn btn-ghost">{t('audit.clear')}</a>
				{/if}
			</div>
		</form>
	</section>

	<section class="table-card" aria-labelledby="audit-table-heading">
		<div class="table-toolbar">
			<h2 id="audit-table-heading">{t('audit.entries', { count: data.items.length })}</h2>
			{#if data.selectedAction}
				<span class="badge">{data.selectedAction}</span>
			{/if}
		</div>

		{#if data.items.length === 0}
			<EmptyState size="sm" inset icon={ScrollText} title={t('audit.empty')} />
		{:else}
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div tabindex="0" role="region" aria-labelledby="audit-table-heading" class="table-wrapper">
				<table
					class="data-table responsive-audit-table"
					style:--label-2={cssText(t('table.action'))}
					style:--label-3={cssText(t('table.actor'))}
					style:--label-4={cssText(t('table.target'))}
					style:--label-5={cssText(t('table.detail'))}
				>
					<caption class="visually-hidden">{t('audit.caption')}</caption>
					<thead>
						<tr>
							<th scope="col">{t('table.date')}</th>
							<th scope="col">{t('table.action')}</th>
							<th scope="col">{t('table.actor')}</th>
							<th scope="col">{t('table.target')}</th>
							<th scope="col">{t('table.detail')}</th>
						</tr>
					</thead>
					<tbody>
						{#each data.items as item (item.id)}
							<tr>
								<th scope="row" class="date-cell">
									<time datetime={item.createdAt}>{formatDate(item.createdAt)}</time>
								</th>
								<td class="action-cell">
									<div class="action-stack">
										<span class="action-label">{item.actionLabel}</span>
										<code class="action-code">{item.action}</code>
									</div>
								</td>
								<td class="actor-cell">
									{#if item.actorName}
										<span class="actor-name">{item.actorName}</span>
										{#if item.actorEmail}
											<span class="sub-meta actor-email">{item.actorEmail}</span>
										{/if}
									{:else}
										<span class="actor-name">{t('audit.system')}</span>
									{/if}
								</td>
								<td class="target-cell">
									<code class="target-code">{item.targetType}</code>
									{#if item.targetId}
										<span class="sub-meta target-id">{item.targetId}</span>
									{/if}
								</td>
								<td class="meta-cell">
									<code class="meta-json">{formatMetadata(item.metadata)}</code>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>

			{#if data.nextCursor || data.hasActiveCursor}
				<div class="table-footer">
					<nav aria-label={t('audit.pagination')} class="pagination-row">
						{#if data.hasActiveCursor}
							<a
								href={data.selectedAction
									? `/admin/audit?action=${encodeURIComponent(data.selectedAction)}`
									: '/admin/audit'}
								class="btn btn-outline btn-sm"
							>
								{t('audit.newest')}
							</a>
						{/if}
						{#if data.nextCursor}
							<a href={buildPageHref(data.nextCursor)} class="btn btn-outline btn-sm">
								{t('audit.next')}
							</a>
						{/if}
					</nav>
				</div>
			{/if}
		{/if}
	</section>
</div>

<style>
	.admin-page {
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}

	.panel {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
		padding: 18px 20px;
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: 12px;
		box-shadow: var(--elevation-sm);
	}

	.table-card {
		overflow: hidden;
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: 12px;
		box-shadow: var(--elevation-sm);
	}

	.filter-form {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		gap: var(--space-3);
	}

	.filter-form .field {
		flex: 1 1 16rem;
	}

	.filter-actions,
	.pagination-row {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.responsive-audit-table {
		--table-cell-align: top;
		--table-label-width: 6.5rem;
		--table-stack-align: start;
	}

	.date-cell {
		white-space: nowrap;
		font: var(--type-meta);
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
	}

	.action-stack {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.action-label {
		font: var(--type-ui);
		font-weight: 600;
		color: var(--foreground);
	}

	.action-code,
	.target-code {
		font: var(--type-micro);
		font-variant-numeric: tabular-nums;
	}

	.action-code {
		color: var(--muted-foreground);
	}

	.target-code {
		color: var(--muted-foreground);
	}

	.actor-name {
		display: block;
		font: var(--type-ui);
		font-weight: 500;
		color: var(--foreground);
	}

	.sub-meta {
		display: block;
		color: var(--muted-foreground);
	}

	.actor-email {
		font: var(--type-meta);
		min-inline-size: 11rem;
		word-break: normal;
		overflow-wrap: anywhere;
	}

	.target-id {
		font: var(--type-micro);
		font-variant-numeric: tabular-nums;
		max-inline-size: 14rem;
		word-break: normal;
		overflow-wrap: anywhere;
	}

	.meta-json {
		display: block;
		font-family: var(--font-mono);
		font-size: 0.75rem;
		line-height: 1.45;
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
		max-inline-size: 22rem;
		word-break: normal;
		overflow-wrap: anywhere;
	}

	@container (width < 640px) {
		.actor-email {
			min-inline-size: 0;
		}

		.target-id,
		.meta-json {
			max-inline-size: none;
		}
	}
</style>
