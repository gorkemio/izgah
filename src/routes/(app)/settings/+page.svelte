<script lang="ts">
	import { watchFieldValidity } from '#lib/client/field-validity.ts';
	import { clearRecentSearches } from '#lib/client/recent-searches.ts';
	import { getLocale, LOCALE_NATIVE_NAMES, LOCALES, t } from '#lib/i18n/index.ts';
	import { instanceName, pageTitle, sourceUrl } from '#lib/instance.ts';
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { NavTabs } from '#lib/components/ui/nav-tabs/index.ts';
	import AvatarForm from '#lib/components/member/AvatarForm.svelte';
	import ChoiceCard from '#lib/components/settings/ChoiceCard.svelte';
	import EffectsForm from '#lib/components/settings/EffectsForm.svelte';
	import Panel from '#lib/components/settings/Panel.svelte';
	import PanelRow from '#lib/components/settings/PanelRow.svelte';
	import ThemeCards from '#lib/components/settings/ThemeCards.svelte';
	import { avatarTone } from '#lib/format/avatar.ts';
	import { getShortcutPreference } from '#lib/client/shortcuts.svelte.ts';
	import type { ThemeChoice } from '#lib/client/theme.svelte.ts';
	import { DEFAULT_PALETTE, type EffectLevel, type Palette } from '#lib/types/appearance.ts';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	const shortcutPreference = getShortcutPreference();
	const currentLocale = getLocale();
	// The layout loads the theme cookie for every app page.
	const themeChoice = $derived((page.data as { theme?: ThemeChoice }).theme ?? 'system');
	const effectLevel = $derived((page.data as { effects?: EffectLevel }).effects ?? 'full');
	const palette = $derived((page.data as { palette?: Palette }).palette ?? DEFAULT_PALETTE);

	let formEl = $state<HTMLFormElement | null>(null);
	let showCurrentPassword = $state(false);
	let showNewPassword = $state(false);
	let submitting = $state(false);
	let currentInvalid = $state(false);
	let newInvalid = $state(false);
	let liveAnnouncement = $state('');

	$effect(() => {
		const formNode = formEl;
		if (!formNode) {
			return;
		}
		return watchFieldValidity(formNode, {
			onstate: (control, invalid) => {
				if (control.name === 'currentPassword') {
					currentInvalid = invalid;
				} else if (control.name === 'newPassword') {
					newInvalid = invalid;
				}
			},
			announce: (message) => {
				liveAnnouncement = message;
			}
		});
	});

	// An instance named after the software would read "Izgah runs on Izgah" (izgah-ui-v4 §10).
	const runsOnItself = instanceName().replace(/^İ/, 'I').toLowerCase() === 'izgah';
</script>

<svelte:head>
	<title>{pageTitle(t('settings.title'))}</title>
</svelte:head>

<div class="settings-page">
	<header class="page-head">
		<h1 tabindex="-1">{t('settings.title')}</h1>
		<p class="page-subtitle">
			{t('settings.lead')}
		</p>
	</header>

	<nav aria-label={t('settings.nav')}>
		<NavTabs
			items={[
				{ href: '/settings', label: t('settings.title'), current: true },
				{ href: '/settings/api-keys', label: t('page.apiKeys'), current: false }
			]}
		/>
	</nav>

	<section
		class="profile tint-surface"
		aria-labelledby="profile-heading"
		style:--tint="var(--avatar-{avatarTone(data.user.id)})"
	>
		<h2 id="profile-heading" class="sr-only">{t('settings.profile')}</h2>
		<AvatarForm user={data.user}>
			<p class="profile-name">{data.user.name}</p>
			<p class="profile-meta">
				<span class="profile-email">{data.user.email}</span>
				<span class="badge">{data.user.role === 'admin' ? t('role.admin') : t('role.member')}</span>
			</p>
		</AvatarForm>
	</section>

	<Panel id="appearance-heading" title={t('settings.appearance')}>
		<ThemeCards theme={themeChoice} {palette} />

		<PanelRow title={t('settings.effects')} hint={t('settings.effectsHint')}>
			<EffectsForm effects={effectLevel} />
		</PanelRow>

		<PanelRow
			title={t('settings.language')}
			titleId="language-heading"
			hint={t('settings.languageHint')}
		>
			<!-- Plain POST + 303: the page reloads in the new language (izgah-i18n-oss.md §2). -->
			<form method="POST" action="?/setLocale" class="locale-form">
				<fieldset aria-labelledby="language-heading">
					{#each LOCALES as code (code)}
						<ChoiceCard
							name="locale"
							value={code}
							lang={code}
							label={LOCALE_NATIVE_NAMES[code]}
							checked={currentLocale === code}
						/>
					{/each}
				</fieldset>
				<!-- An explicit Apply: changing the radio alone must not reload the page, or arrowing
				     through the options would navigate away (WCAG 3.2.2). -->
				<button type="submit" class="btn btn-outline btn-sm">{t('common.apply')}</button>
			</form>
		</PanelRow>

		{#if shortcutPreference}
			<PanelRow
				title={t('settings.shortcuts')}
				for="single-key-shortcuts"
				hint={t('settings.shortcutsHint')}
				hintId="single-key-shortcuts-hint"
			>
				<p class="toggle-row">
					<input
						id="single-key-shortcuts"
						type="checkbox"
						role="switch"
						class="switch"
						aria-describedby="single-key-shortcuts-hint"
						checked={shortcutPreference.enabled}
						onchange={(event) => shortcutPreference.set(event.currentTarget.checked)}
					/>
					<span>
						{shortcutPreference.enabled ? t('settings.shortcutsOn') : t('settings.shortcutsOff')}
					</span>
				</p>
			</PanelRow>
		{/if}
	</Panel>

	<Panel id="password-heading" title={t('settings.password')}>
		<PanelRow title={t('settings.sessionSecurity')} hint={t('settings.sessionSecurityHint')}>
			<div class="password-column">
				{#if form?.passwordChanged}
					<p class="banner banner-success" role="status">
						<span>{form.message}</span>
					</p>
				{/if}

				{#if form?.error}
					<p class="banner banner-error" role="alert">
						<span>{form.error}</span>
					</p>
				{/if}

				<form
					bind:this={formEl}
					method="POST"
					action="?/changePassword"
					class="password-form"
					use:enhance={() => {
						submitting = true;
						return async ({ result, update }) => {
							await update({ reset: result.type === 'success' });
							if (result.type === 'success') {
								currentInvalid = false;
								newInvalid = false;
							}
							submitting = false;
						};
					}}
				>
					<input
						type="email"
						autocomplete="username"
						value={data.user.email}
						readonly
						tabindex="-1"
						class="visually-hidden"
						aria-hidden="true"
					/>

					<div class="field" class:is-invalid={currentInvalid}>
						<label for="currentPassword">{t('settings.currentPassword')}</label>
						<p id="current-password-hint" class="field-hint">
							{t('settings.currentPasswordHint')}
						</p>
						<div class="password-row">
							<input
								id="currentPassword"
								name="currentPassword"
								type={showCurrentPassword ? 'text' : 'password'}
								autocomplete="current-password"
								required
								aria-invalid="false"
								aria-describedby="current-password-hint"
								data-hint="current-password-hint"
								data-error="current-password-error"
								class="input"
							/>
							<button
								type="button"
								class="btn btn-subtle password-toggle"
								aria-pressed={showCurrentPassword}
								aria-controls="currentPassword"
								onclick={() => (showCurrentPassword = !showCurrentPassword)}
							>
								<span>{showCurrentPassword ? t('common.hide') : t('common.show')}</span>
							</button>
						</div>
						<p
							id="current-password-error"
							class="field-error error-msg"
							data-message={t('settings.currentPasswordRequired')}
						>
							{t('settings.currentPasswordRequired')}
						</p>
					</div>

					<div class="field" class:is-invalid={newInvalid}>
						<label for="newPassword">{t('settings.newPassword')}</label>
						<p id="new-password-hint" class="field-hint">
							{t('settings.newPasswordHint')}
						</p>
						<div class="password-row">
							<input
								id="newPassword"
								name="newPassword"
								type={showNewPassword ? 'text' : 'password'}
								autocomplete="new-password"
								minlength="10"
								maxlength="128"
								required
								aria-invalid="false"
								aria-describedby="new-password-hint"
								data-hint="new-password-hint"
								data-error="new-password-error"
								class="input"
							/>
							<button
								type="button"
								class="btn btn-subtle password-toggle"
								aria-pressed={showNewPassword}
								aria-controls="newPassword"
								onclick={() => (showNewPassword = !showNewPassword)}
							>
								<span>{showNewPassword ? t('common.hide') : t('common.show')}</span>
							</button>
						</div>
						<p
							id="new-password-error"
							class="field-error error-msg"
							data-message={t('settings.newPasswordLength')}
						>
							{t('settings.newPasswordLength')}
						</p>
					</div>

					<div>
						<button type="submit" class="btn btn-primary" disabled={submitting}>
							{submitting ? t('settings.updating') : t('settings.updatePassword')}
						</button>
					</div>

					<div class="visually-hidden" aria-live="polite">{liveAnnouncement}</div>
				</form>
			</div>
		</PanelRow>
	</Panel>

	<!-- On phones the rail's account menu is gone; its remaining duties live here (§6). -->
	<Panel id="session-heading" title={t('settings.session')} class="md:hidden">
		<PanelRow title={t('settings.access')} hint={t('settings.accessHint')}>
			<div class="session-actions">
				{#if data.user.role === 'admin'}
					<a href="/admin/users" class="btn btn-subtle">
						<span>{t('settings.adminPanel')}</span>
					</a>
				{/if}
				<form method="POST" action="/logout" onsubmit={() => clearRecentSearches(data.user.id)}>
					<button type="submit" class="btn btn-danger-soft">
						<span>{t('settings.signOut')}</span>
					</button>
				</form>
			</div>
		</PanelRow>
	</Panel>

	<Panel id="about-heading" title={t('settings.about')}>
		<PanelRow
			title={runsOnItself
				? t('settings.softwareSelf')
				: t('settings.software', { name: instanceName() })}
			hint={t('settings.softwareHint')}
		>
			<a href={sourceUrl()} class="btn btn-subtle" rel="noopener noreferrer" target="_blank">
				<span>{t('settings.sourceCode')}</span>
			</a>
		</PanelRow>
	</Panel>
</div>

<style>
	.settings-page {
		display: grid;
		gap: var(--space-5);
		max-inline-size: var(--wide-w);
	}

	.page-head {
		display: grid;
		gap: var(--space-1);
	}

	h1 {
		font: var(--type-display);
		letter-spacing: -0.02em;
	}

	.page-subtitle {
		font: var(--type-ui);
		font-weight: 400;
		color: var(--muted-foreground);
	}

	/* The member's own colour, the one of their initials. */
	.profile {
		padding: 20px;
		background: var(--tint-ground);
		border: 1px solid var(--tint-line);
		border-radius: var(--radius-2xl);
		box-shadow: var(--elevation-sm);
	}

	.profile-name {
		font-size: 22px;
		font-weight: 600;
		line-height: 1.2;
		letter-spacing: -0.02em;
	}

	.profile-meta {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 4px 10px;
		font: var(--type-hint);
		color: var(--muted-foreground);
	}

	.profile-email {
		overflow-wrap: anywhere;
	}

	.locale-form {
		display: grid;
		gap: var(--space-3);
		justify-items: start;
	}

	.locale-form fieldset {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 11rem));
		gap: 10px;
		margin: 0;
		padding: 0;
		border: 0;
	}

	.toggle-row {
		display: flex;
		align-items: center;
		gap: var(--space-3);
		font: var(--type-hint);
		color: var(--muted-foreground);
	}

	/* One switch: a native checkbox with the switch role. */
	.switch {
		position: relative;
		flex: none;
		inline-size: 36px;
		block-size: 22px;
		margin: 0;
		appearance: none;
		background: var(--input);
		border: 0;
		border-radius: 11px;
		cursor: pointer;
		transition: background-color var(--dur-fast) var(--ease);
	}

	.switch::before {
		content: '';
		position: absolute;
		inset: 3px auto auto 3px;
		inline-size: 16px;
		block-size: 16px;
		background: var(--card);
		border-radius: 50%;
		transition: transform var(--dur-fast) var(--ease);
	}

	.switch:checked {
		background: var(--primary);
	}

	.switch:checked::before {
		background: var(--primary-foreground);
		transform: translateX(14px);
	}

	@media (forced-colors: active) {
		.switch {
			border: 1px solid ButtonText;
		}

		.switch::before {
			background: ButtonText;
		}
	}

	.password-column,
	.password-form {
		display: grid;
		gap: var(--space-4);
		max-inline-size: 28rem;
	}

	.password-row {
		display: flex;
		gap: var(--space-2);
	}

	.password-row .input {
		flex: 1;
		min-inline-size: 0;
	}

	.password-toggle {
		flex: none;
	}

	.field.is-invalid input,
	.password-row input:global(.user-invalid-fallback) {
		border-color: var(--destructive);
	}

	/* Shown only after interaction (:user-invalid or the JS fallback class). */
	.error-msg {
		display: none;
	}

	.field.is-invalid .error-msg {
		display: block;
	}

	.session-actions {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-2);
	}
</style>
