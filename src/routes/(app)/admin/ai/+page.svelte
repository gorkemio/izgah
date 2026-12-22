<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import DayChart from '#lib/components/admin/DayChart.svelte';
	import Panel from '#lib/components/settings/Panel.svelte';
	import PanelRow from '#lib/components/settings/PanelRow.svelte';
	import { formatNumber, t } from '#lib/i18n/index.ts';
	import { pageTitle } from '#lib/instance.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const view = $derived(data.view);
	const settings = $derived(view.state.settings);
	const fieldErrors = $derived(
		(form && 'fieldErrors' in form ? form.fieldErrors : undefined) as
			Record<string, string> | undefined
	);

	let busy = $state(false);
	let keyInput = $state<HTMLInputElement | null>(null);
	let provider = $state('');
	$effect(() => {
		provider = settings.provider;
	});

	const providers = ['openrouter', 'anthropic', 'openai', 'gemini', 'custom'] as const;

	const isOn = $derived(
		view.state.aiAllowed &&
			!view.state.keyUnreadable &&
			!settings.pausedReason &&
			settings.enabled &&
			settings.model !== ''
	);

	const status = $derived.by(() => {
		if (!view.state.aiAllowed) {
			return t('ai.state.operatorOff');
		}
		if (view.state.keyUnreadable) {
			return t('ai.state.keyUnreadable');
		}
		if (settings.pausedReason) {
			return t('ai.state.paused');
		}
		if (settings.enabled && settings.model) {
			return t('ai.state.on', {
				provider: t(`ai.provider.${settings.provider}`),
				model: settings.model
			});
		}
		return t('ai.state.off');
	});

	const keepValues: SubmitFunction = () => {
		busy = true;
		return async ({ result, update }) => {
			busy = false;
			await update({ reset: false });
			if (result.type === 'success' && keyInput) {
				keyInput.value = '';
			}
		};
	};
</script>

<svelte:head>
	<title>{pageTitle(t('ai.title'))}</title>
</svelte:head>

<div class="admin-page">
	<header class="page-header">
		<h1 tabindex="-1">{t('ai.title')}</h1>
		<p class="page-lead">{t('ai.lead')}</p>
	</header>

	<p class="ai-status" class:is-on={isOn} role="status">
		{status}
		{#if view.state.aiAllowed && settings.enabled}
			<span class="ai-today">
				{t('ai.today', {
					count: formatNumber(view.requestsToday),
					limit: formatNumber(settings.dailyRequestLimit)
				})}
			</span>
		{/if}
	</p>

	{#if form?.success && form?.message}
		<div class="banner banner-success" role="status"><span>{form.message}</span></div>
	{/if}
	{#if form?.error}
		<div class="banner banner-error" role="alert">
			<span>{form.error}</span>
		</div>
	{/if}

	<form method="POST" action="?/save" use:enhance={keepValues} class="ai-form">
		<Panel>
			<PanelRow heading title={t('ai.history.title')} hint={t('ai.history.lead')}>
				<div class="ai-control">
					<label class="ai-check">
						<input
							type="checkbox"
							name="historySuggestions"
							checked={settings.historySuggestions}
						/>
						<span>{t('ai.history.toggle')}</span>
					</label>
				</div>
			</PanelRow>

			{#if view.state.aiAllowed}
				<input type="hidden" name="aiFields" value="1" />

				<PanelRow heading title={t('ai.provider.title')} hint={t('ai.provider.lead')}>
					<div class="ai-control">
						<label class="ai-check">
							<input type="checkbox" name="enabled" checked={settings.enabled} />
							<span>{t('ai.enabled')}</span>
						</label>

						<fieldset class="ai-fieldset">
							<legend>{t('ai.provider.legend')}</legend>
							{#each providers as option (option)}
								<label class="ai-check">
									<input
										type="radio"
										name="provider"
										value={option}
										checked={settings.provider === option}
										onchange={() => (provider = option)}
									/>
									<span>
										{t(`ai.provider.${option}`)}
										<small>{t(`ai.provider.${option}.hint`)}</small>
									</span>
								</label>
							{/each}
						</fieldset>

						<div class="field" class:is-muted={provider !== 'custom'}>
							<label for="ai-base-url">{t('ai.baseUrl')}</label>
							<input
								id="ai-base-url"
								class="input"
								name="baseUrl"
								type="url"
								inputmode="url"
								autocomplete="off"
								autocorrect="off"
								autocapitalize="none"
								spellcheck="false"
								placeholder="http://127.0.0.1:11434/v1"
								value={settings.baseUrl ?? ''}
								aria-invalid={fieldErrors?.baseUrl ? true : undefined}
								aria-describedby="ai-base-url-hint"
							/>
							<p id="ai-base-url-hint" class="field-hint">
								{fieldErrors?.baseUrl ?? t('ai.baseUrl.hint')}
							</p>
						</div>

						<div class="field">
							<label for="ai-key">{t('ai.key')}</label>
							<input
								bind:this={keyInput}
								id="ai-key"
								class="input"
								name="apiKey"
								type="password"
								autocomplete="off"
								spellcheck="false"
								placeholder={view.state.hasKey && settings.keyHint
									? t('ai.key.stored', { hint: settings.keyHint })
									: t('ai.key.placeholder')}
								aria-invalid={fieldErrors?.apiKey ? true : undefined}
								aria-describedby="ai-key-hint"
							/>
							<p id="ai-key-hint" class="field-hint">{fieldErrors?.apiKey ?? t('ai.key.hint')}</p>
							{#if view.state.hasKey}
								<label class="ai-check">
									<input type="checkbox" name="removeKey" />
									<span>{t('ai.key.remove')}</span>
								</label>
							{/if}
						</div>

						<div class="field">
							<label for="ai-model">{t('ai.model')}</label>
							<input
								id="ai-model"
								class="input"
								name="model"
								list="ai-models"
								autocomplete="off"
								spellcheck="false"
								value={settings.model}
								aria-invalid={fieldErrors?.model ? true : undefined}
								aria-describedby="ai-model-hint"
							/>
							<datalist id="ai-models">
								{#each settings.models as model (model)}
									<option value={model}></option>
								{/each}
							</datalist>
							<p id="ai-model-hint" class="field-hint">
								{fieldErrors?.model ??
									(settings.models.length > 0
										? t('ai.model.listed', { count: settings.models.length })
										: t('ai.model.hint'))}
							</p>
						</div>

						<div class="ai-buttons">
							<button class="btn btn-primary" type="submit" disabled={busy}>{t('ai.save')}</button>
							<button class="btn btn-outline" type="submit" formaction="?/test" disabled={busy}>
								{t('ai.test')}
							</button>
							<button class="btn btn-outline" type="submit" formaction="?/models" disabled={busy}>
								{t('ai.fetchModels')}
							</button>
						</div>
					</div>
				</PanelRow>

				<PanelRow heading title={t('ai.features.title')} hint={t('ai.features.lead')}>
					<div class="ai-control">
						<fieldset class="ai-fieldset">
							<legend>{t('ai.sectionMode')}</legend>
							{#each ['off', 'suggest', 'auto'] as mode (mode)}
								<label class="ai-check">
									<input
										type="radio"
										name="sectionMode"
										value={mode}
										checked={settings.sectionMode === mode}
									/>
									<span>
										{t(`ai.sectionMode.${mode as 'off' | 'suggest' | 'auto'}`)}
										<small>{t(`ai.sectionMode.${mode as 'off' | 'suggest' | 'auto'}.hint`)}</small>
									</span>
								</label>
							{/each}
						</fieldset>
						<label class="ai-check">
							<input type="checkbox" name="summaries" checked={settings.summaries} />
							<span>{t('ai.summaries')} <small>{t('ai.summaries.hint')}</small></span>
						</label>
						<label class="ai-check">
							<input type="checkbox" name="keywords" checked={settings.keywords} />
							<span>{t('ai.keywords')} <small>{t('ai.keywords.hint')}</small></span>
						</label>
					</div>
				</PanelRow>

				<PanelRow heading title={t('ai.privacy.title')} hint={t('ai.privacy.lead')}>
					<div class="ai-control">
						<ul class="ai-sent" role="list">
							{#each [t('ai.privacy.url'), t('ai.privacy.meta'), t('ai.privacy.excerpt'), t('ai.privacy.sections')] as item (item)}
								<li><Check class="size-4" aria-hidden="true" />{item}</li>
							{/each}
						</ul>
						<p class="field-hint">{t('ai.privacy.never')}</p>
						<label class="ai-check">
							<input type="checkbox" name="sendExcerpt" checked={settings.sendExcerpt} />
							<span>{t('ai.privacy.sendExcerpt')}</span>
						</label>
						<label class="ai-check">
							<input type="checkbox" name="includeNotes" checked={settings.includeNotes} />
							<span>{t('ai.privacy.includeNotes')}</span>
						</label>
						<div class="field">
							<label for="ai-excluded">{t('ai.privacy.excluded')}</label>
							<textarea
								id="ai-excluded"
								class="textarea"
								name="excludedDomains"
								rows="3"
								spellcheck="false"
								aria-describedby="ai-excluded-hint">{settings.excludedDomains.join('\n')}</textarea
							>
							<p id="ai-excluded-hint" class="field-hint">{t('ai.privacy.excluded.hint')}</p>
						</div>
					</div>
				</PanelRow>

				<PanelRow heading title={t('ai.limit.title')} hint={t('ai.limit.lead')}>
					<div class="ai-control">
						<div class="field">
							<label for="ai-limit">{t('ai.limit.label')}</label>
							<input
								id="ai-limit"
								class="input ai-limit-input"
								name="dailyRequestLimit"
								type="number"
								min="1"
								max="100000"
								inputmode="numeric"
								value={settings.dailyRequestLimit}
								aria-invalid={fieldErrors?.dailyRequestLimit ? true : undefined}
							/>
							{#if fieldErrors?.dailyRequestLimit}
								<p class="field-error">{fieldErrors.dailyRequestLimit}</p>
							{/if}
						</div>
						<button class="btn btn-primary" type="submit" disabled={busy}>{t('ai.save')}</button>
					</div>
				</PanelRow>
			{:else}
				<PanelRow heading title={t('ai.provider.title')} hint={t('ai.operatorOff.lead')}>
					<div class="ai-control">
						<button class="btn btn-primary" type="submit" disabled={busy}>{t('ai.save')}</button>
					</div>
				</PanelRow>
			{/if}
		</Panel>
	</form>

	<Panel>
		{#if view.state.aiAllowed}
			<PanelRow heading title={t('ai.usage.title')} hint={t('ai.usage.lead')}>
				<div class="ai-control">
					{#if view.usage.length === 0}
						<p class="field-hint">{t('ai.usage.empty')}</p>
					{:else}
						<DayChart
							id="ai-usage-chart"
							title={t('ai.usage.requests')}
							days={view.usageDays}
							todayKey={view.usageDays.at(-1)?.key ?? ''}
							unit={(count) => t('ai.usage.unit', { count })}
							period={t('ai.usage.period')}
						/>
						<table class="ai-usage">
							<thead>
								<tr>
									<th scope="col">{t('ai.usage.day')}</th>
									<th scope="col" class="num">{t('ai.usage.requests')}</th>
									<th scope="col" class="num">{t('ai.usage.input')}</th>
									<th scope="col" class="num">{t('ai.usage.output')}</th>
									<th scope="col" class="num">{t('ai.usage.failures')}</th>
								</tr>
							</thead>
							<tbody>
								{#each view.usage as row (row.day)}
									<tr>
										<th scope="row">{row.day}</th>
										<td class="num">{formatNumber(row.requests)}</td>
										<td class="num">{formatNumber(row.inputTokens)}</td>
										<td class="num">{formatNumber(row.outputTokens)}</td>
										<td class="num" class:is-bad={row.failures > 0}>
											{formatNumber(row.failures)}
										</td>
									</tr>
								{/each}
							</tbody>
						</table>
					{/if}
				</div>
			</PanelRow>
		{/if}

		<PanelRow heading title={t('ai.queue.title')} hint={t('ai.queue.lead')}>
			<div class="ai-control">
				<p>
					{t('ai.queue.counts', {
						queued: view.queue.queued,
						running: view.queue.running,
						dead: view.queue.dead
					})}
				</p>
				<div class="ai-buttons">
					<form method="POST" action="?/retry" use:enhance={keepValues}>
						<button class="btn btn-outline" type="submit" disabled={busy || view.queue.dead === 0}>
							{t('ai.queue.retry')}
						</button>
					</form>
					{#if view.state.aiAllowed}
						<form method="POST" action="?/backfill" use:enhance={keepValues}>
							<button
								class="btn btn-outline"
								type="submit"
								disabled={busy || view.enrichableCount === 0}
							>
								{t('ai.queue.backfill', { count: view.enrichableCount })}
							</button>
						</form>
					{/if}
				</div>
			</div>
		</PanelRow>

		<PanelRow heading title={t('ai.purge.title')} hint={t('ai.purge.lead')}>
			<div class="ai-control">
				<form method="POST" action="?/purge" use:enhance={keepValues} class="ai-purge">
					<label class="ai-check">
						<input type="checkbox" name="confirm" required />
						<span>{t('ai.purge.confirm')}</span>
					</label>
					<button class="btn btn-danger-soft" type="submit" disabled={busy}>
						{t('ai.purge.button')}
					</button>
				</form>
			</div>
		</PanelRow>
	</Panel>
</div>

<style>
	.ai-status {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 10px;
		font: var(--type-ui);
	}

	.ai-status::before {
		inline-size: 8px;
		block-size: 8px;
		content: '';
		background: var(--muted-foreground);
		border-radius: 50%;
	}

	.ai-status.is-on::before {
		background: var(--success);
	}

	.ai-today {
		color: var(--muted-foreground);
		font-variant-numeric: tabular-nums;
	}

	.ai-form {
		display: contents;
	}

	.ai-control {
		display: grid;
		gap: var(--space-3);
		align-content: start;
		min-inline-size: 0;
	}

	.ai-control > .btn {
		justify-self: start;
	}

	.ai-fieldset {
		display: grid;
		gap: var(--space-2);
		margin: 0;
		padding: 0;
		border: 0;
	}

	.ai-fieldset legend {
		margin-block-end: var(--space-1);
		padding: 0;
		font: var(--type-ui);
		font-weight: 600;
	}

	.ai-check {
		display: flex;
		gap: var(--space-2);
		align-items: baseline;
		font-size: 14px;
	}

	.ai-check input {
		flex: none;
		transform: translateY(2px);
	}

	.ai-check small {
		display: block;
		font: var(--type-hint);
		color: var(--muted-foreground);
	}

	.is-muted {
		opacity: 0.72;
	}

	.ai-buttons {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}

	.ai-sent {
		display: grid;
		gap: 6px;
		font-size: 14px;
	}

	.ai-sent li {
		display: flex;
		gap: 8px;
	}

	.ai-sent :global(svg) {
		flex: none;
		margin-block-start: 0.25em;
		color: var(--success);
	}

	.ai-limit-input {
		max-inline-size: 10rem;
	}

	.ai-usage {
		inline-size: 100%;
		border-collapse: collapse;
		font: var(--type-ui);
		font-variant-numeric: tabular-nums;
	}

	.ai-usage th,
	.ai-usage td {
		padding: var(--space-1) var(--space-3) var(--space-1) 0;
		text-align: start;
		border-block-end: 1px solid var(--border);
	}

	.ai-usage thead th {
		color: var(--muted-foreground);
		font-weight: 600;
	}

	.ai-usage .num {
		text-align: end;
	}

	.ai-usage .is-bad {
		color: var(--destructive);
	}

	.ai-purge {
		display: grid;
		gap: var(--space-2);
		justify-items: start;
	}
</style>
