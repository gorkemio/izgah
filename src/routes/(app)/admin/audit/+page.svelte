<script lang="ts">
	import { EmptyState } from '#lib/components/ui/empty/index.ts';
	import ScrollText from '@lucide/svelte/icons/scroll-text';
	import Shield from '@lucide/svelte/icons/shield';
	import SquareTerminal from '@lucide/svelte/icons/square-terminal';
	import UserRound from '@lucide/svelte/icons/user-round';
	import type { Component } from 'svelte';
	import { cssText, t } from '#lib/i18n/index.ts';
	import { pageTitle } from '#lib/instance.ts';
	import { formatDateTimeWithSeconds } from '#lib/format/date.ts';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const formatDate = formatDateTimeWithSeconds;

	/** Recorded values, readable: one line each instead of JSON. */
	function details(meta: Record<string, unknown> | null): { key: string; text: string }[] {
		return Object.entries(meta ?? {}).map(([key, value]) => {
			if (value === null || value === '') return { key, text: '—' };
			if (typeof value === 'boolean') return { key, text: value ? t('audit.yes') : t('audit.no') };
			return { key, text: typeof value === 'string' ? value : JSON.stringify(value) };
		});
	}

	/** The first word of an action says what it is about. */
	const ICONS: Record<string, Component<{ class?: string }>> = {
		user: UserRound,
		admin: Shield,
		cli: SquareTerminal
	};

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

	<section class="table-card" aria-labelledby="audit-table-heading">
		<div class="table-toolbar">
			<h2 id="audit-table-heading">{t('audit.entries', { count: data.items.length })}</h2>
			<form method="GET" action="/admin/audit" class="filter-form">
				<div class="filter-field">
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
					<button type="submit" class="btn btn-outline btn-sm">{t('audit.filter')}</button>
					{#if data.selectedAction || data.hasActiveCursor}
						<a href="/admin/audit" class="btn btn-ghost btn-sm">{t('audit.clear')}</a>
					{/if}
				</div>
			</form>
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
							{@const Icon = ICONS[item.action.split('.')[0]] ?? ScrollText}
							<tr>
								<th scope="row" class="date-cell">
									<time datetime={item.createdAt}>{formatDate(item.createdAt)}</time>
								</th>
								<td class="action-cell">
									<div class="action">
										<span class="action-icon" aria-hidden="true"><Icon class="size-3.5" /></span>
										<div class="stack">
											<span class="action-label">{item.actionLabel}</span>
											<code class="action-code">{item.action}</code>
										</div>
									</div>
								</td>
								<td class="actor-cell">
									<div class="stack">
										<span class="actor-name">{item.actorName ?? t('audit.system')}</span>
										{#if item.actorName && item.actorEmail}
											<span class="sub-meta actor-email">{item.actorEmail}</span>
										{/if}
									</div>
								</td>
								<td class="target-cell">
									<div class="stack">
										<code class="target-code">{item.targetType}</code>
										{#if item.targetId}
											<span class="sub-meta target-id">{item.targetId}</span>
										{/if}
									</div>
								</td>
								<td class="meta-cell">
									<div class="stack">
										{#each details(item.metadata) as detail (detail.key)}
											<span class="detail">
												<code>{detail.key}</code>
												{detail.text}
											</span>
										{:else}
											—
										{/each}
									</div>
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
	.filter-form,
	.filter-field {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2);
	}

	.filter-form {
		min-inline-size: 0;
	}

	.filter-field {
		flex-wrap: nowrap;
		min-inline-size: 0;
	}

	.filter-field label {
		flex: none;
		font: var(--type-hint);
		color: var(--muted-foreground);
	}

	.filter-field select {
		inline-size: auto;
		min-inline-size: 0;
		max-inline-size: 18rem;
	}

	.filter-actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.responsive-audit-table {
		--table-cell-align: top;
		--table-label-width: 6.5rem;
		--table-stack-align: start;
	}

	.action {
		display: flex;
		gap: 10px;
	}

	.action-icon {
		flex: none;
		display: grid;
		place-items: center;
		inline-size: 28px;
		block-size: 28px;
		color: var(--muted-foreground);
		background: var(--muted);
		border-radius: 8px;
	}

	.stack {
		display: grid;
		gap: 2px;
		min-inline-size: 0;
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
		color: var(--muted-foreground);
	}

	.actor-name {
		font: var(--type-ui);
		font-weight: 500;
		color: var(--foreground);
	}

	.sub-meta {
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

	.meta-cell {
		font: var(--type-hint);
	}

	.detail {
		max-inline-size: 20rem;
		overflow-wrap: anywhere;
	}

	.detail code {
		margin-inline-end: 4px;
		font-family: var(--font-mono);
		font-size: 0.75rem;
		color: var(--muted-foreground);
	}

	@container (width < 640px) {
		.actor-email {
			min-inline-size: 0;
		}

		.target-id,
		.detail {
			max-inline-size: none;
		}
	}
</style>
