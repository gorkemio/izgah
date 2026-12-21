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
	let emailInvalid = $state(false);
	let passwordInvalid = $state(false);
	let liveAnnouncement = $state('');

	const currentNext = $derived(form?.next ?? data.next);
	// Bound (not a one-way `value`) so an address typed before hydration is kept, not reset.
	let email = $derived(form?.email ?? '');

	$effect(() => {
		const formNode = formEl;
		if (!formNode) {
			return;
		}
		return watchFieldValidity(formNode, {
			onstate: (control, invalid) => {
				if (control.name === 'email') {
					emailInvalid = invalid;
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
	<title>{pageTitle(t('login.title'))}</title>
</svelte:head>

<AuthLayout>
	<section class="auth-card" aria-labelledby="login-heading">
		<header class="auth-header">
			<h1 id="login-heading">{t('login.heading', { name: instanceName() })}</h1>
			<p class="subtitle">{t('login.subtitle')}</p>
		</header>

		{#if data.resetSuccess}
			<p class="banner banner-success" role="status">
				<span>{t('login.passwordUpdated')}</span>
			</p>
		{/if}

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
			<input type="hidden" name="next" value={currentNext} />

			<div class="field" class:is-invalid={emailInvalid}>
				<label for="email">{t('login.email')}</label>
				<p id="email-hint" class="hint">{t('login.emailHint')}</p>
				<input
					id="email"
					name="email"
					type="email"
					autocomplete="username"
					autocorrect="off"
					autocapitalize="none"
					spellcheck="false"
					enterkeyhint="next"
					required
					aria-invalid="false"
					aria-describedby="email-hint"
					data-hint="email-hint"
					data-error="email-error"
					bind:value={email}
				/>
				<p id="email-error" class="error-msg" data-message={t('admin.emailInvalid')}>
					<span>{t('admin.emailInvalid')}</span>
				</p>
			</div>

			<div class="field" class:is-invalid={passwordInvalid}>
				<label for="password">{t('login.password')}</label>
				<p id="password-hint" class="hint">{t('login.passwordHint')}</p>
				<div class="password-row">
					<input
						id="password"
						name="password"
						type={showPassword ? 'text' : 'password'}
						autocomplete="current-password"
						enterkeyhint="done"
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
				<p id="password-error" class="error-msg" data-message={t('login.passwordRequired')}>
					<span>{t('login.passwordRequired')}</span>
				</p>
			</div>

			<button type="submit" class="primary-btn" disabled={submitting}>
				{submitting ? t('login.signingIn') : t('login.title')}
			</button>

			<div class="visually-hidden" aria-live="polite">{liveAnnouncement}</div>
		</form>

		<p class="auth-foot-hint">
			{t('login.noAccount')}
		</p>
	</section>
</AuthLayout>
