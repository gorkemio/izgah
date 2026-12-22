<!--
  Appearance in the settings (izgah-ui-v6.md §8): the mode, and the palette of each scheme, as cards
  that show a corner of the feed in that theme. A choice applies at once and is stored in a cookie by
  /settings?/setTheme and /settings?/setPalette.
-->
<script lang="ts">
	import { enhance } from '$app/forms';
	import { page } from '$app/state';
	import { originOf } from '#lib/client/theme-reveal.ts';
	import { getThemeState, type ThemeChoice } from '#lib/client/theme.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { t } from '#lib/i18n/index.ts';
	import {
		DARK_THEME_VALUES,
		DEFAULT_PALETTE,
		LIGHT_THEME_VALUES,
		pickAllowed,
		type Palette
	} from '#lib/types/appearance.ts';
	import ChoiceCard from './ChoiceCard.svelte';
	import PanelRow from './PanelRow.svelte';
	import ThemePreview from './ThemePreview.svelte';

	interface Props {
		/** Server-rendered choices; the shared ThemeState wins once it exists. */
		theme: ThemeChoice;
		palette: Palette;
	}

	let { theme, palette }: Props = $props();

	const themeState = getThemeState();
	const mode = $derived(themeState?.value ?? theme);
	const chosen = $derived(themeState?.palette ?? palette);
	const returnTo = $derived(`${page.url.pathname}${page.url.search}`);

	const modes = [
		['system', t('theme.system')],
		['light', t('theme.light')],
		['dark', t('theme.dark')]
	] as const;

	const palettes = $derived([
		{
			scheme: 'light',
			name: 'lightTheme',
			legend: t('palette.lightTheme'),
			options: LIGHT_THEME_VALUES
		},
		{
			scheme: 'dark',
			name: 'darkTheme',
			legend: t('palette.darkTheme'),
			options: DARK_THEME_VALUES
		}
	] as const);

	const submit = (event: Event & { currentTarget: HTMLInputElement }) =>
		event.currentTarget.form?.requestSubmit();

	/** The page stays as it is; the forms' actions live on /settings. */
	const orWarn =
		(message: string) =>
		async ({
			result,
			update
		}: {
			result: { type: string };
			update: (options: { navigate: boolean }) => Promise<void>;
		}) => {
			if (result.type === 'success') return;
			toasts.push(message, { tone: 'error' });
			await update({ navigate: false });
		};
</script>

<PanelRow title={t('settings.colorMode')} hint={t('settings.colorModeHint')}>
	<form
		method="POST"
		action="/settings?/setTheme"
		use:enhance={({ formData, formElement }) => {
			themeState?.apply(
				String(formData.get('theme') ?? 'system') as ThemeChoice,
				originOf(formElement.querySelector('.choice:has(:checked)'))
			);
			return orWarn(t('theme.saveFailed'));
		}}
	>
		<fieldset class="cards is-three">
			<legend class="sr-only">{t('settings.modeLegend')}</legend>
			{#each modes as [value, label] (value)}
				<ChoiceCard name="theme" {value} {label} checked={mode === value} onchange={submit}>
					<ThemePreview scheme={value} palette={chosen} />
				</ChoiceCard>
			{/each}
		</fieldset>
		<input type="hidden" name="returnTo" value={returnTo} />
		<noscript><button type="submit" class="btn btn-outline">{t('common.apply')}</button></noscript>
	</form>
</PanelRow>

<PanelRow title={t('settings.palette')} hint={t('settings.paletteHint')}>
	<form
		method="POST"
		action="/settings?/setPalette"
		class="palette-form"
		data-testid="palette-form"
		use:enhance={({ formData }) => {
			themeState?.applyPalette({
				lightTheme: pickAllowed(
					LIGHT_THEME_VALUES,
					formData.get('lightTheme'),
					DEFAULT_PALETTE.lightTheme
				),
				darkTheme: pickAllowed(
					DARK_THEME_VALUES,
					formData.get('darkTheme'),
					DEFAULT_PALETTE.darkTheme
				)
			});
			return orWarn(t('palette.saveFailed'));
		}}
	>
		{#each palettes as { scheme, name, legend, options } (name)}
			<fieldset class="cards">
				<legend>{legend}</legend>
				{#each options as value (value)}
					<ChoiceCard
						{name}
						{value}
						label={value === 'contrast' ? t('palette.highContrast') : t('palette.default')}
						checked={chosen[name] === value}
						onchange={submit}
					>
						<ThemePreview {scheme} palette={{ ...chosen, [name]: value }} />
					</ChoiceCard>
				{/each}
			</fieldset>
		{/each}
		<p class="palette-hint">{t('palette.hint')}</p>
		<input type="hidden" name="returnTo" value={returnTo} />
		<noscript><button type="submit" class="btn btn-outline">{t('common.apply')}</button></noscript>
	</form>
</PanelRow>

<style>
	.cards {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
		min-inline-size: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}

	.cards.is-three {
		grid-template-columns: repeat(3, minmax(0, 1fr));
	}

	legend {
		padding: 0 0 8px;
		font: var(--type-ui);
	}

	.palette-form {
		display: grid;
		gap: var(--space-4);
	}

	.palette-hint {
		font: var(--type-hint);
		color: var(--muted-foreground);
	}

	@media (min-width: 1100px) {
		.palette-form {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.palette-hint {
			grid-column: 1 / -1;
		}
	}
</style>
