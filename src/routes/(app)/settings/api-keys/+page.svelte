<script lang="ts">
	import { watchFieldValidity } from '#lib/client/field-validity.ts';
	import Panel from '#lib/components/settings/Panel.svelte';
	import PanelRow from '#lib/components/settings/PanelRow.svelte';
	import CopyButton from '#lib/components/ui/CopyButton.svelte';
	import { EmptyState } from '#lib/components/ui/empty/index.ts';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import { t } from '#lib/i18n/index.ts';
	import { pageTitle, sourceUrl } from '#lib/instance.ts';
	import { page } from '$app/state';
	import { NavTabs } from '#lib/components/ui/nav-tabs/index.ts';
	import { formatWhen } from '#lib/format/date.ts';
	import { enhance } from '$app/forms';
	import Dialog from '#lib/components/platform/Dialog.svelte';
	import type { ActionData, PageData } from './$types';

	interface PendingRevokeKey {
		id: string;
		name: string;
		keyPrefix: string;
	}

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let createFormEl = $state<HTMLFormElement | null>(null);
	let nameInvalid = $state(false);
	let creating = $state(false);
	let revoking = $state(false);
	let liveAnnouncement = $state('');

	const copyWords = { copied: t('apiKeys.copied'), failed: t('apiKeys.copyFailed') };

	let revokeDialogOpen = $state(false);
	let pendingRevoke = $state<PendingRevokeKey | null>(null);
	const atKeyLimit = $derived(data.apiKeys.length >= data.maxKeys);

	function formatDate(value: Date | string | null): string {
		if (!value) {
			return t('apiKeys.neverUsed');
		}
		const date = value instanceof Date ? value : new Date(value);
		return formatWhen(date);
	}

	$effect(() => {
		const formNode = createFormEl;
		if (!formNode) {
			return;
		}
		return watchFieldValidity(formNode, {
			onstate: (control, invalid) => {
				if (control.name === 'name') {
					nameInvalid = invalid;
				}
			},
			announce: (message) => {
				liveAnnouncement = message;
			}
		});
	});

	function openRevokeDialog(key: PendingRevokeKey): void {
		pendingRevoke = key;
		revokeDialogOpen = true;
	}

	function handleRevokeDialogClose(): void {
		pendingRevoke = null;
	}
</script>

<svelte:head>
	<title>{pageTitle(t('apiKeys.title'))}</title>
</svelte:head>

<div class="settings-container">
	<header class="page-head">
		<div class="page-head-copy">
			<h1 tabindex="-1">{t('apiKeys.title')}</h1>
			<p class="lead">
				{t('apiKeys.lead', { max: data.maxKeys })}
			</p>
		</div>
		<span class="badge badge-accent">
			{t('apiKeys.activeOf', { count: data.apiKeys.length, max: data.maxKeys })}
		</span>
	</header>

	<nav aria-label={t('settings.nav')}>
		<NavTabs
			items={[
				{ href: '/settings', label: t('settings.title'), current: false },
				{ href: '/settings/api-keys', label: t('page.apiKeys'), current: true }
			]}
		/>
	</nav>

	{#if form?.createdKey}
		<section class="secret-box" aria-labelledby="new-key-heading">
			<div class="secret-head">
				<h2 id="new-key-heading">{t('apiKeys.created', { name: form.createdKey.name })}</h2>
			</div>
			<p class="secret-warning">
				{t('apiKeys.showOnce')}
			</p>
			<div class="secret-row">
				<code id="new-api-key-value">{form.createdKey.rawKey}</code>
				<CopyButton
					text={form.createdKey.rawKey}
					label={t('apiKeys.copy')}
					announce={copyWords}
					class="btn btn-primary btn-sm"
					iconClass="size-3.5"
				/>
			</div>
		</section>
	{/if}

	{#if form?.revokedKeyId}
		<div class="banner banner-success" role="status">
			<span>{t('apiKeys.revoked')}</span>
		</div>
	{/if}

	{#if form?.revokeError}
		<div class="banner banner-error" role="alert">
			<span>{form.revokeError}</span>
		</div>
	{/if}

	<Panel id="extension-heading" title={t('apiKeys.extensionTitle')}>
		<PanelRow
			title={t('apiKeys.serverAddress')}
			for="instance-origin"
			hint={t('apiKeys.extensionStep')}
			hintId="instance-origin-hint"
		>
			<div class="address">
				<input
					id="instance-origin"
					class="input instance-origin"
					type="url"
					readonly
					value={page.url.origin}
					aria-describedby="instance-origin-hint"
					onfocus={(event) => event.currentTarget.select()}
				/>
				<CopyButton
					text={page.url.origin}
					label={t('apiKeys.copyAddress')}
					announce={copyWords}
					class="btn btn-outline"
					iconClass="size-3.5"
				/>
			</div>
			<a
				href={`${sourceUrl()}/tree/main/extensions#readme`}
				class="btn btn-subtle btn-sm"
				rel="noopener noreferrer"
				target="_blank"
			>
				<span>{t('apiKeys.extensionGuide')}</span>
			</a>
		</PanelRow>
	</Panel>

	<Panel id="create-key-heading" title={t('apiKeys.createHeading')}>
		<PanelRow title={t('apiKeys.access')} hint={t('apiKeys.accessHint')}>
			<div class="create-column">
				{#if form?.createError}
					<div class="banner banner-error" role="alert">
						<span>{form.createError}</span>
					</div>
				{/if}

				{#if atKeyLimit}
					<p class="banner banner-warn">
						<span>
							{t('apiKeys.limitReached', { max: data.maxKeys })}
						</span>
					</p>
				{/if}

				<form
					bind:this={createFormEl}
					method="POST"
					action="?/create"
					class="create-form"
					use:enhance={() => {
						creating = true;
						return async ({ result, update }) => {
							await update({ reset: result.type === 'success' });
							if (result.type === 'success') {
								nameInvalid = false;
							}
							creating = false;
						};
					}}
				>
					<div class="field" class:is-invalid={nameInvalid}>
						<label for="key-name">{t('apiKeys.name')}</label>
						<p id="key-name-hint" class="field-hint">
							{t('apiKeys.nameHint')}
						</p>
						<input
							id="key-name"
							name="name"
							type="text"
							maxlength="80"
							required
							disabled={atKeyLimit}
							aria-invalid="false"
							aria-describedby="key-name-hint"
							data-hint="key-name-hint"
							data-error="key-name-error"
							value={form?.name ?? ''}
							class="input"
						/>
						<p
							id="key-name-error"
							class="field-error error-msg"
							data-message={t('apiKey.nameEmpty')}
						>
							<span>{t('apiKey.nameEmpty')}</span>
						</p>
					</div>

					<div>
						<button type="submit" class="btn btn-primary" disabled={creating || atKeyLimit}>
							{creating ? t('apiKeys.creating') : t('apiKeys.createHeading')}
						</button>
					</div>

					<div class="visually-hidden" aria-live="polite">{liveAnnouncement}</div>
				</form>
			</div>
		</PanelRow>
	</Panel>

	<section class="table-card" aria-labelledby="active-keys-heading">
		<header class="table-toolbar">
			<h2 id="active-keys-heading" class="section-title-plain">{t('apiKeys.active')}</h2>
			<span class="toolbar-count">{t('common.records', { count: data.apiKeys.length })}</span>
		</header>

		{#if data.apiKeys.length === 0}
			<EmptyState size="sm" inset icon={KeyRound} title={t('apiKeys.empty')} />
		{:else}
			<ul class="key-list" role="list">
				{#each data.apiKeys as key (key.id)}
					<li class="key-item">
						<div class="key-meta">
							<div class="key-title-row">
								<strong class="key-name">{key.name}</strong>
								<code class="key-prefix">{key.keyPrefix}…</code>
								<span class="status-pill status-active">
									<span class="status-dot" aria-hidden="true"></span>
									<span>{t('apiKeys.statusActive')}</span>
								</span>
							</div>
							<p class="key-dates">
								{t('apiKeys.dates', {
									created: formatDate(key.createdAt),
									used: formatDate(key.lastUsedAt)
								})}
							</p>
						</div>
						<button
							type="button"
							class="btn btn-danger-soft btn-sm"
							onclick={() =>
								openRevokeDialog({
									id: key.id,
									name: key.name,
									keyPrefix: key.keyPrefix
								})}
						>
							{t('apiKeys.revoke')}
						</button>
					</li>
				{/each}
			</ul>
		{/if}
	</section>
</div>

<Dialog
	bind:open={revokeDialogOpen}
	titleId="revoke-dialog-title"
	onClose={handleRevokeDialogClose}
>
	{#snippet children({ closeNow })}
		<h2 id="revoke-dialog-title" class="dialog-title">{t('apiKeys.revokeTitle')}</h2>
		{#if pendingRevoke}
			<p class="dialog-body">
				{t('apiKeys.revokeConfirm', { name: pendingRevoke.name, prefix: pendingRevoke.keyPrefix })}
			</p>
		{/if}
		<form
			method="POST"
			action="?/revoke"
			use:enhance={() => {
				revoking = true;
				return async ({ update }) => {
					await update();
					revoking = false;
					closeNow('confirmed');
				};
			}}
		>
			<input type="hidden" name="keyId" value={pendingRevoke?.id ?? ''} />
			<div class="dialog-actions">
				<!-- svelte-ignore a11y_autofocus -->
				<button type="button" class="btn btn-subtle" autofocus onclick={() => closeNow('cancel')}>
					{t('common.cancel')}
				</button>
				<button type="submit" class="btn btn-danger" disabled={revoking}>
					{revoking ? t('apiKeys.revoking') : t('apiKeys.revokeKey')}
				</button>
			</div>
		</form>
	{/snippet}
</Dialog>

<style>
	.settings-container {
		max-inline-size: var(--wide-w);
		display: grid;
		gap: var(--space-6);
	}

	.page-head {
		display: flex;
		flex-wrap: wrap;
		align-items: flex-end;
		justify-content: space-between;
		gap: var(--space-3);
	}

	.page-head-copy {
		display: grid;
		gap: var(--space-1);
		min-inline-size: 0;
	}

	h1 {
		font: var(--type-display);
		letter-spacing: -0.02em;
		color: var(--foreground);
	}

	.lead {
		margin: 0;
		font: var(--type-ui);
		font-weight: 400;
		color: var(--muted-foreground);
		font-variant-numeric: tabular-nums;
	}

	.address {
		display: flex;
		gap: var(--space-2);
		max-inline-size: 28rem;
		margin-block-end: var(--space-3);
	}

	.instance-origin {
		min-inline-size: 0;
		font-family: var(--font-mono);
	}

	.section-title-plain {
		font: var(--type-section);
		color: var(--foreground);
	}

	.create-column {
		display: grid;
		gap: var(--space-3);
		min-inline-size: 0;
		max-inline-size: 28rem;
	}

	/* One-time secret box: distinct accent-soft Studio alert surface. */
	.secret-box {
		display: grid;
		gap: var(--space-3);
		padding: var(--space-4);
		background: color-mix(in oklab, var(--primary) 12%, transparent);
		border: 1px solid color-mix(in oklab, var(--primary) 40%, transparent);
		border-radius: var(--radius-2xl);
	}

	@media (min-width: 640px) {
		.secret-box {
			padding: var(--space-5);
		}
	}

	.secret-head {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		color: var(--link);
	}

	.secret-box h2 {
		font: var(--type-section);
		color: var(--link);
	}

	.secret-warning {
		font: var(--type-hint);
		color: var(--foreground);
	}

	.secret-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-3);
	}

	.secret-row code {
		font: var(--type-meta);
		font-variant-numeric: tabular-nums;
		padding: var(--space-2) var(--space-3);
		color: var(--foreground);
		background: var(--card);
		border: 1px solid color-mix(in oklab, var(--primary) 40%, transparent);
		border-radius: 6px;
		word-break: break-all;
	}

	.create-form {
		display: grid;
		gap: var(--space-4);
	}

	.field input:is(:user-invalid, :global(.user-invalid-fallback)),
	.field.is-invalid input {
		border-color: var(--destructive);
	}

	.error-msg {
		display: none;
		align-items: center;
		gap: var(--space-1);
	}

	.field:has(:is(:user-invalid, :global(.user-invalid-fallback))) .error-msg,
	.field.is-invalid .error-msg {
		display: flex;
	}

	.table-toolbar {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-2);
		padding: var(--space-3) var(--space-4);
		border-block-end: 1px solid var(--border);
	}

	.toolbar-count {
		font: var(--type-meta);
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
	}

	.key-list {
		list-style: none;
		margin: 0;
		padding: 0;
		display: grid;
	}

	.key-item {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		padding: var(--space-4);
		border-block-end: 1px solid var(--border);
		transition: background-color var(--dur-fast) var(--ease);
	}

	.key-item:last-child {
		border-block-end: 0;
	}

	.key-item:hover {
		background: var(--muted);
	}

	.key-meta {
		display: grid;
		gap: 4px;
		min-inline-size: 0;
	}

	.key-title-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: var(--space-2);
	}

	.key-name {
		font: var(--type-ui);
		font-weight: 600;
		color: var(--foreground);
	}

	.key-prefix {
		font: var(--type-meta);
		font-variant-numeric: tabular-nums;
		padding: 1px 7px;
		color: var(--muted-foreground);
		background: var(--muted);
		border: 1px solid var(--border);
		border-radius: 4px;
	}

	.key-dates {
		font: var(--type-meta);
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
	}

	.dialog-title {
		font: var(--type-section);
		font-size: 1.125rem;
		margin-block-end: var(--space-3);
		color: var(--foreground);
	}

	.dialog-body {
		margin-block-end: var(--space-4);
		color: var(--muted-foreground);
	}

	.dialog-actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: var(--space-2);
	}
</style>
