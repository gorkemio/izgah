<script lang="ts">
	import { watchFieldValidity } from '#lib/client/field-validity.ts';
	import { t } from '#lib/i18n/index.ts';
	import { pageTitle } from '#lib/instance.ts';
	import AuthLayout from '#lib/components/auth/AuthLayout.svelte';
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let formEl = $state<HTMLFormElement | null>(null);
	let showPassword = $state(false);
	let submitting = $state(false);
	let passwordInvalid = $state(false);
	let liveAnnouncement = $state('');

	const tokenGone = $derived(Boolean(form && 'tokenGone' in form && form.tokenGone));

	$effect(() => {
		const formNode = formEl;
		if (!formNode) {
			return;
		}
		return watchFieldValidity(formNode, {
			onstate: (control, invalid) => {
				if (control.name === 'password') {
					passwordInvalid = invalid;
				}
			},
			announce: (message) => {
				liveAnnouncement = message;
			}
		});
	});
</script>

<svelte:head>
	<title>{pageTitle(t('reset.title'))}</title>
</svelte:head>

<AuthLayout>
	<section class="auth-card" aria-labelledby="reset-heading">
		{#if tokenGone}
			<header class="auth-header">
				<h1 id="reset-heading">{t('reset.invalidHeading')}</h1>
			</header>
			<div class="banner banner-error" role="alert">
				<span>{form?.error ?? t('reset.invalid')}</span>
			</div>
			<p class="link-row">
				<a href="/login" class="btn btn-subtle">
					<span>{t('auth.backToSignIn')}</span>
				</a>
			</p>
		{:else}
			<header class="auth-header">
				<h1 id="reset-heading">{t('reset.heading')}</h1>
				<p class="subtitle">
					{t('reset.subtitle')}
				</p>
			</header>

			{#if form?.error}
				<div class="banner banner-error" role="alert">
					<span>{form.error}</span>
				</div>
			{/if}

			<form
				bind:this={formEl}
				method="POST"
				use:enhance={() => {
					submitting = true;
					return async ({ update }) => {
						await update({ reset: false });
						submitting = false;
					};
				}}
			>
				<input type="hidden" name="token" value={data.token} />

				<div class="field">
					<label for="reset-email">{t('login.email')}</label>
					<input
						id="reset-email"
						type="email"
						autocomplete="username"
						value={data.email}
						readonly
						aria-readonly="true"
					/>
				</div>

				<div class="field" class:is-invalid={passwordInvalid}>
					<label for="password">{t('invite.newPassword')}</label>
					<p id="password-hint" class="hint">{t('reset.passwordHint')}</p>
					<div class="password-row">
						<input
							id="password"
							name="password"
							type={showPassword ? 'text' : 'password'}
							autocomplete="new-password"
							enterkeyhint="done"
							minlength="10"
							maxlength="128"
							required
							aria-invalid="false"
							aria-describedby="password-hint"
							data-hint="password-hint"
							data-error="password-error"
						/>
						<button
							type="button"
							class="toggle-btn"
							aria-pressed={showPassword}
							aria-controls="password"
							onclick={() => (showPassword = !showPassword)}
						>
							<span>{showPassword ? t('common.hide') : t('common.show')}</span>
						</button>
					</div>
					<p id="password-error" class="error-msg" data-message={t('auth.passwordLength')}>
						<span>{t('auth.passwordLength')}</span>
					</p>
				</div>

				<button type="submit" class="primary-btn" disabled={submitting}>
					{submitting ? t('reset.updating') : t('settings.updatePassword')}
				</button>

				<div class="visually-hidden" aria-live="polite">{liveAnnouncement}</div>
			</form>
		{/if}
	</section>
</AuthLayout>
