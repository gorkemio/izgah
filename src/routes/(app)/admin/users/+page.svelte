<script lang="ts">
	import { copyText } from '#lib/client/copy.ts';
	import DialogHeader from '#lib/components/platform/DialogHeader.svelte';
	import MemberAvatar from '#lib/components/member/MemberAvatar.svelte';
	import { cssText, t } from '#lib/i18n/index.ts';
	import { pageTitle } from '#lib/instance.ts';
	import { formatWhen } from '#lib/format/date.ts';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import Link2 from '@lucide/svelte/icons/link-2';
	import MailOpen from '@lucide/svelte/icons/mail-open';
	import Users from '@lucide/svelte/icons/users';
	import { onMount } from 'svelte';
	import { enhance, type SubmitFunction } from '$app/forms';
	import type { AdminUserItem } from '#lib/server/admin/service.ts';
	import StatTile from '#lib/components/admin/StatTile.svelte';
	import Dialog from '#lib/components/platform/Dialog.svelte';
	import PopoverPanel from '#lib/components/platform/PopoverPanel.svelte';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let busy = $state(false);
	/** Roles picked in the table and not saved yet. */
	let pickedRoles = $state<Record<string, string>>({});

	const submitRow: SubmitFunction = () => {
		busy = true;
		return async ({ update }) => {
			await update();
			busy = false;
		};
	};

	type IssuedLinkPayload = {
		kind: 'invite' | 'password_reset';
		url: string;
		expiresAt: string;
		userId: string;
		userName: string;
		userEmail: string;
	};

	let issuedDialogOpen = $state(false);
	let activeIssuedLink = $state<IssuedLinkPayload | null>(null);
	let lastHandledLinkUrl = $state<string | null>(null);

	let disableDialogOpen = $state(false);
	let disableTarget = $state<AdminUserItem | null>(null);
	let disableOpener = $state<HTMLElement | null>(null);

	let copyAreaEl = $state<HTMLDivElement | null>(null);
	let copyBubbleVisible = $state(false);
	let copyBubbleText = $state('');
	let copyRepeatToggle = false;
	let copyHideTimer: number | null = null;

	const userStats = $derived.by(() => {
		let active = 0;
		let pending = 0;
		let openInvites = 0;
		let passive = 0;
		let admins = 0;
		let totalShares = 0;

		for (const user of data.users) {
			totalShares += user.shareCount;
			if (!user.isActive) {
				passive += 1;
				continue;
			}
			if (user.role === 'admin') {
				admins += 1;
			}
			if (!user.emailVerified && !user.hasPassword) {
				pending += 1;
				if (user.hasOpenInvite) {
					openInvites += 1;
				}
			} else {
				active += 1;
			}
		}

		return { active, pending, openInvites, passive, admins, totalShares };
	});

	onMount(() => {
		return () => {
			if (copyHideTimer !== null) {
				window.clearTimeout(copyHideTimer);
			}
		};
	});

	$effect(() => {
		const issued = form?.issuedLink as IssuedLinkPayload | undefined;
		if (issued && issued.url && issued.url !== lastHandledLinkUrl) {
			lastHandledLinkUrl = issued.url;
			activeIssuedLink = issued;
			copyBubbleVisible = false;
			copyBubbleText = '';
			issuedDialogOpen = true;
		}
	});

	async function performCopyFromSource(sourceId: string) {
		const sourceEl = document.getElementById(sourceId);
		const text =
			sourceEl instanceof HTMLInputElement || sourceEl instanceof HTMLTextAreaElement
				? sourceEl.value
				: (sourceEl?.textContent?.trim() ?? '');
		if (!text) {
			return;
		}

		const copied = await copyText(text);

		copyRepeatToggle = !copyRepeatToggle;
		const baseText = copied ? t('error.copied') : t('error.copyManually');
		copyBubbleText = copyRepeatToggle ? baseText : `${baseText}\u00A0`;
		copyBubbleVisible = true;

		if (copyHideTimer !== null) {
			window.clearTimeout(copyHideTimer);
		}
		copyHideTimer = window.setTimeout(() => {
			copyBubbleVisible = false;
		}, 2200);
	}

	$effect(() => {
		const root = copyAreaEl;
		if (!root) {
			return;
		}
		const supportsCommandEvent = typeof window !== 'undefined' && 'CommandEvent' in window;

		if (supportsCommandEvent) {
			const handleCommand = (event: Event) => {
				const cmdEvent = event as Event & { command?: string };
				if (cmdEvent.command !== '--copy') {
					return;
				}
				const target = event.target as HTMLElement | null;
				const sourceId = target?.id ?? '';
				if (!sourceId) {
					return;
				}
				event.stopImmediatePropagation();
				void performCopyFromSource(sourceId);
			};
			root.addEventListener('command', handleCommand, true);
			return () => {
				root.removeEventListener('command', handleCommand, true);
			};
		}

		const handleFallbackClick = (event: MouseEvent) => {
			const target = event.target as HTMLElement | null;
			const btn = target?.closest<HTMLButtonElement>('button[command="--copy"]');
			if (!btn) {
				return;
			}
			const sourceId = btn.getAttribute('commandfor') ?? '';
			if (sourceId) {
				void performCopyFromSource(sourceId);
			}
		};
		root.addEventListener('click', handleFallbackClick);
		return () => {
			root.removeEventListener('click', handleFallbackClick);
		};
	});

	function openDisableDialog(user: AdminUserItem, event: MouseEvent) {
		// The menu is closed by then, so focus goes back to its button.
		const row = (event.currentTarget as HTMLElement).closest('tr');
		disableOpener = row?.querySelector<HTMLElement>('.row-menu-trigger') ?? null;
		disableTarget = user;
		disableDialogOpen = true;
	}

	function restoreDisableFocus() {
		disableTarget = null;
		const opener = disableOpener;
		disableOpener = null;
		if (opener && opener.isConnected) {
			opener.focus();
		}
	}

	function formatDate(iso: string | null): string {
		if (!iso) {
			return '—';
		}
		return formatWhen(iso);
	}

	function getUserStatusLabel(user: AdminUserItem): string {
		if (!user.isActive) {
			return t('users.statusPassive');
		}
		if (!user.emailVerified && !user.hasPassword) {
			return user.hasOpenInvite ? t('users.statusInvitePending') : t('users.statusInviteExpired');
		}
		return t('users.statusActive');
	}

	const inviteValues = $derived.by(() => {
		if (form?.actionType === 'invite' && form.values) {
			return form.values as { name?: string; email?: string; role?: string };
		}
		return {};
	});
</script>

<svelte:head>
	<title>{pageTitle(t('users.title'))}</title>
</svelte:head>

<div class="admin-page">
	<header class="page-header">
		<h1 tabindex="-1">{t('users.title')}</h1>
		<p class="page-lead">
			{t('users.lead')}
		</p>
	</header>

	<section class="stat-tiles" aria-label={t('users.summary')}>
		<StatTile
			icon={Users}
			label={t('users.kpiActive')}
			value={userStats.active}
			note="{t('users.kpiAdmins', { count: userStats.admins })}{userStats.passive > 0
				? ` ${t('users.kpiPassive', { count: userStats.passive })}`
				: ''}"
		/>
		<StatTile
			icon={MailOpen}
			label={t('users.kpiPending')}
			value={userStats.pending}
			note={userStats.openInvites > 0
				? t('users.kpiValid', { count: userStats.openInvites })
				: t('users.kpiNoInvites')}
		/>
		<StatTile
			icon={Link2}
			label={t('users.kpiShares')}
			value={userStats.totalShares}
			note={t('users.kpiAccounts', { count: data.users.length })}
		/>
	</section>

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

	<section class="form-panel" aria-labelledby="invite-heading">
		<div>
			<h2 id="invite-heading">{t('users.inviteTitle')}</h2>
			<p class="hint">
				{t('users.inviteLead')}
			</p>
		</div>

		<form
			method="POST"
			action="?/invite"
			class="invite-form"
			use:enhance={() => {
				busy = true;
				return async ({ result, update }) => {
					await update({ reset: result.type === 'success' });
					busy = false;
				};
			}}
		>
			<div class="form-grid">
				<div class="field">
					<label for="invite-name">{t('invite.name')}</label>
					<input
						id="invite-name"
						name="name"
						type="text"
						required
						minlength="2"
						maxlength="120"
						value={inviteValues.name ?? ''}
						placeholder={t('users.namePlaceholder')}
					/>
				</div>

				<div class="field">
					<label for="invite-email">{t('settings.email')}</label>
					<input
						id="invite-email"
						name="email"
						type="email"
						required
						autocorrect="off"
						autocapitalize="none"
						spellcheck={false}
						value={inviteValues.email ?? ''}
						placeholder={t('users.emailPlaceholder')}
					/>
				</div>
			</div>

			<fieldset class="role-fieldset">
				<legend>{t('settings.role')}</legend>
				<div class="radio-group">
					<label class="radio-option" for="invite-role-member">
						<input
							id="invite-role-member"
							type="radio"
							name="role"
							value="member"
							checked={inviteValues.role !== 'admin'}
						/>
						<span>{t('role.member')}</span>
					</label>
					<label class="radio-option" for="invite-role-admin">
						<input
							id="invite-role-admin"
							type="radio"
							name="role"
							value="admin"
							checked={inviteValues.role === 'admin'}
						/>
						<span>{t('role.admin')}</span>
					</label>
				</div>
			</fieldset>

			<div class="form-actions">
				<button type="submit" class="btn btn-primary" disabled={busy}>
					{busy ? t('users.creating') : t('users.createInvite')}
				</button>
			</div>
		</form>
	</section>

	<section class="table-card" aria-labelledby="users-table-heading">
		<div class="table-toolbar">
			<h2 id="users-table-heading">{t('users.tableTitle', { count: data.users.length })}</h2>
			<span class="table-summary">
				{t('users.tableSummary', {
					active: userStats.active,
					pending: userStats.pending,
					passive: userStats.passive
				})}
			</span>
		</div>

		<!-- svelte-ignore a11y_no_noninteractive_tabindex -->
		<div tabindex="0" role="region" aria-labelledby="users-table-heading" class="table-wrapper">
			<table
				class="data-table responsive-users-table"
				style:--label-2={cssText(t('table.status'))}
				style:--label-3={cssText(t('table.share'))}
				style:--label-4={cssText(t('table.role'))}
				style:--label-5={cssText(t('table.joined'))}
				style:--label-6={cssText(t('table.actions'))}
			>
				<caption class="visually-hidden">{t('users.tableCaption')}</caption>
				<thead>
					<tr>
						<th scope="col">{t('users.colMember')}</th>
						<th scope="col">{t('table.status')}</th>
						<th scope="col" class="num-col">{t('table.share')}</th>
						<th scope="col">{t('table.role')}</th>
						<th scope="col">{t('table.joined')}</th>
						<th scope="col" class="actions-col">{t('table.actions')}</th>
					</tr>
				</thead>
				<tbody>
					{#each data.users as user (user.id)}
						<tr class:is-disabled={!user.isActive}>
							<th scope="row" class="user-cell">
								<div class="member-cell">
									<MemberAvatar
										id={user.id}
										name={user.name}
										avatarAssetKey={user.avatarAssetKey}
										class="size-8 text-[11px]"
									/>
									<div class="member-meta">
										<span class="user-name">{user.name}</span>
										<span class="user-email">{user.email}</span>
									</div>
								</div>
							</th>
							<td>
								<span
									class="status-pill"
									class:status-active={user.isActive && (user.emailVerified || user.hasPassword)}
									class:status-pending={user.isActive && !user.emailVerified && !user.hasPassword}
									class:status-passive={!user.isActive}
								>
									<span class="status-dot" aria-hidden="true"></span>
									<span>{getUserStatusLabel(user)}</span>
								</span>
							</td>
							<td class="num-col">{user.shareCount}</td>
							<td class="role-cell">
								{#if user.isActive}
									<form
										method="POST"
										action="?/changeRole"
										class="inline-role-form"
										use:enhance={submitRow}
									>
										<input type="hidden" name="userId" value={user.id} />
										<label for="role-{user.id}" class="visually-hidden">
											{t('users.roleFor', { name: user.name })}
										</label>
										<select
											id="role-{user.id}"
											name="role"
											value={pickedRoles[user.id] ?? user.role}
											onchange={(event) => (pickedRoles[user.id] = event.currentTarget.value)}
											class="role-select w-auto pointer-fine:min-h-7 pointer-fine:py-0 pointer-fine:text-[13px]"
										>
											<option value="member">{t('role.member')}</option>
											<option value="admin">{t('role.admin')}</option>
										</select>
										{#if (pickedRoles[user.id] ?? user.role) !== user.role}
											<button type="submit" class="btn btn-subtle btn-sm" disabled={busy}>
												{t('users.saveRole')} <span class="visually-hidden">({user.name})</span>
											</button>
										{/if}
									</form>
								{:else}
									<span class="passive-role">
										{user.role === 'admin' ? t('role.admin') : t('role.member')}
									</span>
								{/if}
							</td>
							<td class="date-cell">
								<time datetime={user.createdAt}>{formatDate(user.createdAt)}</time>
							</td>
							<td class="actions-cell">
								{#if user.isActive}
									{@const invited = !user.emailVerified && !user.hasPassword}
									<PopoverPanel
										triggerLabel={t('users.actionsFor', { name: user.name })}
										iconOnly
										triggerClass="row-menu-trigger"
									>
										{#snippet trigger()}
											<Ellipsis class="size-4" aria-hidden="true" />
										{/snippet}
										{#snippet children({ close })}
											<div class="row-menu">
												<form
													method="POST"
													action={invited ? '?/regenerateInvite' : '?/resetPassword'}
													use:enhance={submitRow}
													onsubmit={() => close()}
												>
													<input type="hidden" name="userId" value={user.id} />
													<button type="submit" disabled={busy}>
														{invited ? t('users.renewInvite') : t('users.resetPassword')}
														<span class="visually-hidden">({user.name})</span>
													</button>
												</form>
												{#if user.avatarAssetKey}
													<form
														method="POST"
														action="?/removeAvatar"
														use:enhance={submitRow}
														onsubmit={() => close()}
													>
														<input type="hidden" name="userId" value={user.id} />
														<button
															type="submit"
															disabled={busy}
															aria-label={t('admin.avatarRemoveLabel', { name: user.name })}
														>
															{t('admin.avatarRemove')}
														</button>
													</form>
												{/if}
												<button
													type="button"
													class="is-danger"
													disabled={busy}
													onclick={(event) => {
														close();
														openDisableDialog(user, event);
													}}
												>
													{t('users.disable')} <span class="visually-hidden">({user.name})</span>
												</button>
											</div>
										{/snippet}
									</PopoverPanel>
								{:else}
									<span class="disabled-meta">
										{t('users.disabledAt', { date: formatDate(user.disabledAt) })}
									</span>
								{/if}
							</td>
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	</section>
</div>

<Dialog bind:open={issuedDialogOpen} titleId="issued-link-dialog-title" closedby="any">
	{#snippet children({ closeNow })}
		<div class="dialog-panel" bind:this={copyAreaEl}>
			<DialogHeader
				class="mb-0"
				titleId="issued-link-dialog-title"
				title={activeIssuedLink?.kind === 'invite'
					? t('users.inviteLinkTitle')
					: t('users.resetLinkTitle')}
				onclose={() => closeNow()}
			/>

			<p class="dialog-desc">
				{t('users.linkShownOnce', {
					name: activeIssuedLink?.userName ?? '',
					email: activeIssuedLink?.userEmail ?? ''
				})}
			</p>

			<div class="copy-field-group">
				<label for="issued-link-value">{t('users.link')}</label>
				<div class="copy-row">
					<input
						id="issued-link-value"
						type="url"
						readonly
						value={activeIssuedLink?.url ?? ''}
						class="readonly-url-input min-w-0 flex-1 font-mono pointer-fine:text-[13px]"
					/>
					<div class="copy-btn-wrapper">
						<button
							type="button"
							class="btn btn-primary"
							command="--copy"
							commandfor="issued-link-value"
						>
							{t('users.copyLink')}
						</button>
						<span
							class="copy-bubble"
							class:is-visible={copyBubbleVisible}
							role="status"
							aria-live="polite"
						>
							{copyBubbleText}
						</span>
					</div>
				</div>
				{#if activeIssuedLink?.expiresAt}
					<p class="hint">
						{t('users.validUntil')}
						<time class="mono-inline" datetime={activeIssuedLink.expiresAt}>
							{formatDate(activeIssuedLink.expiresAt)}
						</time>
					</p>
				{/if}
			</div>

			<div class="dialog-footer">
				<button type="button" class="btn btn-outline" onclick={() => closeNow()}>
					{t('common.close')}
				</button>
			</div>
		</div>
	{/snippet}
</Dialog>

<Dialog
	bind:open={disableDialogOpen}
	titleId="disable-user-dialog-title"
	closedby="closerequest"
	onClose={restoreDisableFocus}
>
	{#snippet children({ closeNow })}
		<div class="dialog-panel">
			<DialogHeader
				class="mb-0"
				titleId="disable-user-dialog-title"
				title={t('users.disableTitle')}
				onclose={() => closeNow()}
			/>

			<p class="dialog-desc">
				{t('users.disableDialog', {
					name: disableTarget?.name ?? t('users.selectedMember'),
					email: disableTarget?.email ?? ''
				})}
			</p>

			<form
				method="POST"
				action="?/disable"
				use:enhance={() => {
					busy = true;
					return async ({ update }) => {
						await update();
						busy = false;
						closeNow();
					};
				}}
			>
				<input type="hidden" name="userId" value={disableTarget?.id ?? ''} />
				<div class="dialog-footer">
					<!-- svelte-ignore a11y_autofocus -->
					<button type="button" class="btn btn-outline" autofocus onclick={() => closeNow()}>
						{t('common.cancel')}
					</button>
					<button type="submit" class="btn btn-danger" disabled={busy || !disableTarget}>
						{busy ? t('users.disabling') : t('users.disableConfirm')}
					</button>
				</div>
			</form>
		</div>
	{/snippet}
</Dialog>

<style>
	.mono-inline {
		font: var(--type-meta);
		font-variant-numeric: tabular-nums;
	}

	.invite-form {
		display: flex;
		flex-direction: column;
		gap: var(--space-4);
	}

	.copy-field-group label {
		font: var(--type-ui);
		font-weight: 600;
	}

	.role-fieldset legend {
		font: var(--type-ui);
		font-weight: 600;
		padding: 0 var(--space-1);
		color: var(--foreground);
	}

	.radio-group {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-4);
	}

	.radio-option {
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		min-block-size: 36px;
		font: var(--type-ui);
		cursor: pointer;
	}

	.radio-option input {
		inline-size: 1rem;
		block-size: 1rem;
	}

	.table-wrapper {
		position: relative;
	}

	.responsive-users-table {
		--table-cell-pad: var(--space-3);
	}

	.responsive-users-table tbody tr.is-disabled {
		background: var(--muted);
		color: var(--muted-foreground);
	}

	.user-cell {
		font: var(--type-ui);
		min-inline-size: 12rem;
	}

	.member-cell {
		display: flex;
		align-items: center;
		gap: 10px;
	}

	.member-meta {
		display: flex;
		flex-direction: column;
		gap: 2px;
		min-inline-size: 0;
	}

	.user-name {
		font: var(--type-ui);
		font-weight: 600;
		color: var(--foreground);
	}

	.is-disabled .user-name {
		color: var(--muted-foreground);
	}

	.user-email {
		font: var(--type-meta);
		color: var(--muted-foreground);
		word-break: normal;
		white-space: nowrap;
	}

	.responsive-users-table tbody td.num-col {
		font: var(--type-meta);
		font-variant-numeric: tabular-nums;
		color: var(--foreground);
	}

	.responsive-users-table tbody tr.is-disabled td.num-col {
		color: var(--muted-foreground);
	}

	.inline-role-form {
		display: flex;
		flex-wrap: nowrap;
		align-items: center;
		gap: var(--space-1);
	}

	.passive-role {
		font: var(--type-ui);
		color: var(--muted-foreground);
	}

	.actions-cell {
		text-align: end;
	}

	.actions-cell :global(.row-menu-trigger) {
		display: inline-grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		color: var(--muted-foreground);
		background: none;
		border: 0;
		border-radius: 8px;
		cursor: pointer;
	}

	.actions-cell :global(.row-menu-trigger:hover),
	.row-menu button:hover {
		color: var(--foreground);
		background: var(--accent);
	}

	.row-menu {
		display: grid;
		gap: 1px;
		min-inline-size: 11rem;
		padding: 4px;
	}

	.row-menu button {
		inline-size: 100%;
		min-block-size: 32px;
		padding: 0 10px;
		font: var(--type-ui);
		color: var(--foreground);
		text-align: start;
		background: none;
		border: 0;
		border-radius: 6px;
		cursor: pointer;
	}

	.row-menu .is-danger {
		color: var(--destructive);
	}

	.disabled-meta {
		font: var(--type-meta);
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
		white-space: nowrap;
	}

	@media (pointer: coarse) {
		.role-select,
		.radio-option,
		.row-menu button {
			min-block-size: 44px;
		}
	}

	@container (width < 640px) {
		.inline-role-form {
			justify-content: flex-start;
			flex-wrap: wrap;
		}

		.actions-cell {
			text-align: start;
		}

		.actions-cell :global(.row-menu-trigger) {
			margin-inline-start: -8px;
		}

		.user-cell {
			min-inline-size: 0;
		}

		.user-email {
			white-space: normal;
			overflow-wrap: anywhere;
		}
	}

	.copy-field-group {
		display: flex;
		flex-direction: column;
		gap: var(--space-2);
	}

	.copy-row {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
		align-items: center;
	}

	.copy-btn-wrapper {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
	}

	.copy-bubble {
		opacity: 0;
		transition: opacity var(--dur-base) var(--ease);
		font: var(--type-micro);
		color: var(--success);
		background: var(--success-soft);
		border: 1px solid color-mix(in oklab, var(--success) 40%, transparent);
		border-radius: 9999px;
		padding: 2px 10px;
		pointer-events: none;
	}

	.copy-bubble.is-visible {
		opacity: 1;
	}

	.hint {
		margin: 0;
		font: var(--type-hint);
		color: var(--muted-foreground);
	}
</style>
