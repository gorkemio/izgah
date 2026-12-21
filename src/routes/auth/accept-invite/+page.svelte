<script lang="ts">
	import { watchFieldValidity } from '#lib/client/field-validity.ts';
	import { t } from '#lib/i18n/index.ts';
	import { instanceName, pageTitle } from '#lib/instance.ts';
	import AuthLayout from '#lib/components/auth/AuthLayout.svelte';
	import { enhance } from '$app/forms';
	import type { ActionData, PageData } from './$types';

	let { data, form }: { data: PageData; form: ActionData } = $props();

	let formEl = $state<HTMLFormElement | null>(null);
	let showPassword = $state(false);
	let submitting = $state(false);
	let nameInvalid = $state(false);
	let passwordInvalid = $state(false);
	let liveAnnouncement = $state('');

	const tokenGone = $derived(Boolean(form && 'tokenGone' in form && form.tokenGone));
	// Bound (not a one-way `value`) so a name typed before hydration is kept, not reset.
	let name = $derived(
		form && 'name' in form && typeof form.name === 'string' ? form.name : data.user.name
	);

	$effect(() => {
		const formNode = formEl;
		if (!formNode) {
			return;
		}
		return watchFieldValidity(formNode, {
			onstate: (control, invalid) => {
				if (control.name === 'name') {
					nameInvalid = invalid;
				} else if (control.name === 'password') {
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
	<title>{pageTitle(t('invite.title'))}</title>
</svelte:head>

<AuthLayout>
	<section class="auth-card" aria-labelledby="invite-heading">
		{#if tokenGone}
			<header class="auth-header">
				<h1 id="invite-heading">{t('invite.invalidHeading')}</h1>
			</header>
			<div class="banner banner-error" role="alert">
				<span>{form?.error ?? t('invite.invalid')}</span>
			</div>
			<p class="link-row">
				<a href="/login" class="btn btn-subtle">
					<span>{t('auth.backToSignIn')}</span>
				</a>
			</p>
		{:else}
			<header class="auth-header">
				<h1 id="invite-heading">{t('invite.heading', { name: instanceName() })}</h1>
				<p class="subtitle">{t('invite.subtitle')}</p>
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
					<label for="invite-email">{t('login.email')}</label>
					<input
						id="invite-email"
						type="email"
						autocomplete="username"
						value={data.user.email}
						readonly
						aria-readonly="true"
					/>
				</div>

				<div class="field" class:is-invalid={nameInvalid}>
					<label for="name">{t('invite.name')}</label>
					<p id="name-hint" class="hint">
						{t('invite.nameHint')}
					</p>
					<input
						id="name"
						name="name"
						type="text"
						autocomplete="name"
						enterkeyhint="next"
						maxlength="120"
						required
						aria-invalid="false"
						aria-describedby="name-hint"
						data-hint="name-hint"
						data-error="name-error"
						bind:value={name}
					/>
					<p id="name-error" class="error-msg" data-message={t('auth.nameEmpty')}>
						<span>{t('auth.nameEmpty')}</span>
					</p>
				</div>

				<div class="field" class:is-invalid={passwordInvalid}>
					<label for="password">{t('invite.newPassword')}</label>
					<p id="password-hint" class="hint">
						{t('invite.passwordHint')}
					</p>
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
					{submitting ? t('invite.activating') : t('invite.submit')}
				</button>

				<div class="visually-hidden" aria-live="polite">{liveAnnouncement}</div>
			</form>
		{/if}
	</section>
</AuthLayout>
