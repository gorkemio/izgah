<script lang="ts">
	import { EmptyState } from '#lib/components/ui/empty/index.ts';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import Clock from '@lucide/svelte/icons/clock';
	import LoaderCircle from '@lucide/svelte/icons/loader-circle';
	import TriangleAlert from '@lucide/svelte/icons/triangle-alert';
	import StatTile from '#lib/components/admin/StatTile.svelte';
	import { cssText, t } from '#lib/i18n/index.ts';
	import { pageTitle } from '#lib/instance.ts';
	import { formatWhen } from '#lib/format/date.ts';
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let busy = $state(false);

	const formatDate = formatWhen;
</script>

<svelte:head>
	<title>{pageTitle(t('jobs.title'))}</title>
</svelte:head>

<div class="admin-page">
	<header class="page-header">
		<h1 tabindex="-1">{t('jobs.heading')}</h1>
		<p class="page-lead">
			{t('jobs.lead')}
		</p>
	</header>

	{#if form?.success && form?.message}
		<div class="banner banner-success" role="status">
			<span>{form.message}</span>
		</div>
	{/if}

	{#if form?.error}
		<div class="banner banner-error" role="alert">
			<span>{form.error}</span>
		</div>
	{/if}

	<section class="stat-tiles" aria-label={t('jobs.summary')}>
		<StatTile icon={Clock} label={t('jobs.queued')} value={data.summary.queued} />
		<StatTile icon={LoaderCircle} label={t('jobs.running')} value={data.summary.running} />
		<StatTile icon={CircleCheck} label={t('jobs.done')} value={data.summary.completed} />
		<StatTile
			icon={TriangleAlert}
			label={t('jobs.dead')}
			value={data.summary.dead}
			alert={data.summary.dead > 0}
		/>
	</section>

	<section class="table-card" aria-labelledby="dead-jobs-heading">
		<div class="table-toolbar">
			<h2 id="dead-jobs-heading">{t('jobs.failedTitle', { count: data.deadJobs.length })}</h2>
			{#if data.deadJobs.length > 0}
				<form
					method="POST"
					action="?/retryAll"
					use:enhance={() => {
						busy = true;
						return async ({ update }) => {
							await update();
							busy = false;
						};
					}}
				>
					<button type="submit" class="btn btn-primary btn-sm" disabled={busy}>
						{busy ? t('jobs.requeueing') : t('jobs.retryAll')}
					</button>
				</form>
			{/if}
		</div>

		{#if data.deadJobs.length === 0}
			<EmptyState size="sm" inset icon={CircleCheck} title={t('jobs.empty')} />
		{:else}
			<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
			<div tabindex="0" role="region" aria-labelledby="dead-jobs-heading" class="table-wrapper">
				<table
					class="data-table responsive-jobs-table"
					style:--label-2={cssText(t('table.attempts'))}
					style:--label-3={cssText(t('table.error'))}
					style:--label-4={cssText(t('table.updated'))}
					style:--label-5={cssText(t('table.action'))}
				>
					<caption class="visually-hidden">{t('jobs.caption')}</caption>
					<thead>
						<tr>
							<th scope="col">{t('jobs.colTarget')}</th>
							<th scope="col" class="num-col">{t('table.attempts')}</th>
							<th scope="col">{t('table.error')}</th>
							<th scope="col">{t('table.updated')}</th>
							<th scope="col" class="actions-col">{t('table.action')}</th>
						</tr>
					</thead>
					<tbody>
						{#each data.deadJobs as job (job.id)}
							<tr>
								<th scope="row" class="job-url-cell">
									<div class="job-url-stack">
										<span class="job-domain">{job.title ?? job.domain}</span>
										<a href="/resources/{job.resourceId}" class="job-link">{job.targetUrl}</a>
									</div>
								</th>
								<td class="num-col">{job.attempts}</td>
								<td class="error-cell">
									<div class="error-stack">
										<code class="error-code">{job.lastErrorCode ?? 'UNKNOWN'}</code>
										{#if job.lastErrorMessage}
											<span class="error-detail">{job.lastErrorMessage}</span>
										{/if}
									</div>
								</td>
								<td class="date-cell">
									<time datetime={job.updatedAt}>{formatDate(job.updatedAt)}</time>
								</td>
								<td>
									<div class="row-actions">
										<form
											method="POST"
											action="?/retry"
											use:enhance={() => {
												busy = true;
												return async ({ update }) => {
													await update();
													busy = false;
												};
											}}
										>
											<input type="hidden" name="jobId" value={job.id} />
											<button type="submit" class="btn btn-subtle btn-sm" disabled={busy}>
												{t('jobs.retry')} <span class="visually-hidden">({job.domain})</span>
											</button>
										</form>
									</div>
								</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>
</div>

<style>
	.responsive-jobs-table {
		--table-cell-align: top;
	}

	.job-url-stack {
		display: flex;
		flex-direction: column;
		gap: 2px;
	}

	.error-stack {
		display: flex;
		flex-direction: column;
		gap: 4px;
	}

	.job-domain {
		font: var(--type-ui);
		font-weight: 600;
		color: var(--foreground);
	}

	.job-link {
		font: var(--type-meta);
		color: var(--muted-foreground);
		word-break: normal;
		overflow-wrap: anywhere;
	}

	.responsive-jobs-table tbody td.num-col {
		font: var(--type-meta);
		font-variant-numeric: tabular-nums;
	}

	.error-code {
		align-self: flex-start;
		display: inline-flex;
		align-items: center;
		padding: 2px 9px;
		border-radius: 9999px;
		border: 1px solid color-mix(in oklab, var(--destructive) 40%, transparent);
		background: color-mix(in oklab, var(--destructive) 10%, transparent);
		font: var(--type-micro);
		font-variant-numeric: tabular-nums;
		letter-spacing: 0.02em;
		color: var(--destructive);
		white-space: nowrap;
	}

	.error-detail {
		font: var(--type-hint);
		color: var(--muted-foreground);
	}
</style>
