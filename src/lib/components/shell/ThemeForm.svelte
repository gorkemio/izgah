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
	}

	let { theme }: Props = $props();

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

<form method="POST" action="/settings?/setTheme" class="theme-form" use:enhance={handleEnhance}>
	<fieldset>
		<legend>{t('theme.legend')}</legend>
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
					<Icon class="size-3.5" aria-hidden="true" />
					<span>{label}</span>
				</label>
			{/each}
		</div>
	</fieldset>
	<input type="hidden" name="returnTo" value={returnTo} />
	<noscript><button type="submit" class="btn btn-outline">{t('common.apply')}</button></noscript>
</form>

<style>
	.theme-option {
		position: relative;
		display: inline-flex;
		align-items: center;
		justify-content: center;
		gap: 5px;
		min-block-size: 28px;
		font: var(--type-ui);
		font-size: 0.75rem;
		color: var(--muted-foreground);
		border-radius: 7px;
		cursor: pointer;
		transition:
			background-color var(--dur-fast) var(--ease),
			color var(--dur-fast) var(--ease);
	}

	/* Account menu: three equal segments between hairlines; the radio covers its segment. */
	fieldset {
		min-inline-size: 0;
		margin: 5px 0;
		padding: 5px 2px 7px;
		border: solid var(--hairline);
		border-width: 1px 0;
	}

	legend {
		float: inline-start;
		inline-size: 100%;
		padding: 3px 6px 6px;
		font-size: 0.6875rem;
		font-weight: 500;
		color: var(--muted-foreground);
	}

	.theme-options {
		clear: both;
		display: grid;
		grid-template-columns: repeat(3, 1fr);
		gap: 2px;
		padding: 2px;
		background: var(--muted);
		border-radius: 9px;
	}

	.theme-option input {
		position: absolute;
		inset: 0;
		margin: 0;
		appearance: none;
		border-radius: 7px;
		cursor: pointer;
	}

	.theme-option:hover {
		color: var(--foreground);
	}

	.theme-option:has(:checked) {
		font-weight: 500;
		color: var(--foreground);
		background: var(--card);
		box-shadow: var(--edge), var(--elevation-sm);
	}

	@media (pointer: coarse) {
		.theme-form .theme-option {
			min-block-size: 44px;
		}
	}

	@media (forced-colors: active) {
		.theme-option:has(:checked) {
			forced-color-adjust: none;
			color: HighlightText;
			background: Highlight;
		}
	}
</style>
