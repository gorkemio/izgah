<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { page } from '$app/state';
	import { originOf } from '#lib/client/theme-reveal.ts';
	import { getThemeState, type ThemeChoice } from '#lib/client/theme.svelte.ts';
	import Monitor from '@lucide/svelte/icons/monitor';
	import Moon from '@lucide/svelte/icons/moon';
	import Sun from '@lucide/svelte/icons/sun';

	interface Props {
		/** Server-rendered choice; the shared ThemeState wins once it exists. */
		theme: ThemeChoice;
		variant?: 'menu' | 'list';
		legend?: string;
	}

	let { theme, variant = 'menu', legend = t('theme.legend') }: Props = $props();

	const themeState = getThemeState();
	const current = $derived(themeState?.value ?? theme);
	const returnTo = $derived(`${page.url.pathname}${page.url.search}`);

	const options = [
		['system', t('theme.system'), Monitor],
		['light', t('theme.light'), Sun],
		['dark', t('theme.dark'), Moon]
	] as const;

	// Works without JS (POST + 303); with JS the page is not reloaded (izgah-ui-v2 §9).
	const handleEnhance: SubmitFunction = ({ formData, formElement }) => {
		const chosen = String(formData.get('theme') ?? 'system') as ThemeChoice;
		themeState?.apply(chosen, originOf(formElement.querySelector('label:has(:checked)')));
		return async ({ result, update }) => {
			if (result.type !== 'success') {
				toasts.push(t('theme.saveFailed'), { tone: 'error' });
				// The action lives on /settings; stay on the current page (SvelteKit 3 would navigate).
				await update({ navigate: false });
			}
		};
	};
</script>

<form
	method="POST"
	action="/settings?/setTheme"
	class="theme-form is-{variant}"
	use:enhance={handleEnhance}
>
	<fieldset>
		<legend>{legend}</legend>
		<div class="theme-options">
			{#each options as [value, label, Icon] (value)}
				<label class="theme-option">
					<input
						type="radio"
						name="theme"
						{value}
						checked={current === value}
						onchange={(event) => event.currentTarget.form?.requestSubmit()}
					/>
					{#if variant === 'menu'}<Icon class="size-3.5" aria-hidden="true" />{/if}
					<span>{label}</span>
				</label>
			{/each}
		</div>
	</fieldset>
	<input type="hidden" name="returnTo" value={returnTo} />
	<noscript><button type="submit" class="btn btn-outline">{t('common.apply')}</button></noscript>
</form>

<style>
	fieldset {
		margin: 0;
		padding: 0;
		border: 0;
		min-inline-size: 0;
	}

	.theme-option {
		display: inline-flex;
		align-items: center;
		gap: 7px;
		font: var(--type-ui);
		cursor: pointer;
		transition:
			background-color var(--dur-fast) var(--ease),
			color var(--dur-fast) var(--ease),
			border-color var(--dur-fast) var(--ease);
	}

	/* Account menu: three equal segments between hairlines; the radio covers its segment. */
	.is-menu fieldset {
		margin-block: 5px;
		padding: 5px 2px 7px;
		border-block: 1px solid var(--hairline);
	}

	.is-menu legend {
		float: inline-start;
		inline-size: 100%;
		padding: 3px 6px 6px;
		font-size: 0.6875rem;
		font-weight: 500;
		color: var(--muted-foreground);
	}

	.is-menu .theme-options {
		clear: both;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 2px;
		padding: 2px;
		background: var(--muted);
		border-radius: 9px;
	}

	.is-menu .theme-option {
		position: relative;
		justify-content: center;
		gap: 5px;
		min-block-size: 28px;
		font-size: 0.75rem;
		color: var(--muted-foreground);
		border-radius: 7px;
	}

	.is-menu .theme-option input {
		position: absolute;
		inset: 0;
		margin: 0;
		appearance: none;
		border-radius: 7px;
		cursor: pointer;
	}

	.is-menu .theme-option:hover {
		color: var(--foreground);
	}

	.is-menu .theme-option:has(:checked) {
		font-weight: 500;
		color: var(--foreground);
		background: var(--card);
		box-shadow: var(--edge), var(--elevation-sm);
	}

	/* Settings: a plain radio list (izgah-ui-v4 §7), native radios with visible labels. */
	.is-list legend {
		position: absolute;
		inline-size: 1px;
		block-size: 1px;
		overflow: hidden;
		clip-path: inset(50%);
		white-space: nowrap;
	}

	.is-list .theme-options {
		display: grid;
		gap: 2px;
	}

	.is-list .theme-option {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-block-size: 32px;
		font: var(--type-ui);
		font-weight: 400;
		color: var(--foreground);
		cursor: pointer;
	}

	.is-list .theme-option:has(input:checked) {
		font-weight: 600;
	}

	.is-list input {
		inline-size: 16px;
		block-size: 16px;
		margin: 0;
	}

	@media (pointer: coarse) {
		.theme-form .theme-option {
			min-block-size: 44px;
		}
	}

	@media (forced-colors: active) {
		.is-menu .theme-option:has(:checked) {
			forced-color-adjust: none;
			color: HighlightText;
			background: Highlight;
		}
	}
</style>
