import { getContext, setContext } from 'svelte';
import { revealTheme, type RevealOrigin } from '#lib/client/theme-reveal.ts';
import {
	colorSchemeFor,
	DEFAULT_PALETTE,
	type Palette,
	type ThemePreference
} from '#lib/types/appearance.ts';

export type ThemeChoice = ThemePreference;

const CONTEXT_KEY = Symbol('izgah.theme-state');

function schemeOf(choice: ThemeChoice): 'light' | 'dark' {
	if (choice !== 'system') {
		return choice;
	}
	return window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
}

/**
 * The current mode and palette, shared by every appearance picker on the page (account menu and
 * /settings "Appearance") so they never disagree after a JS switch (izgah-ui-v2 §9, izgah-themes §5).
 */
export class ThemeState {
	value = $state<ThemeChoice>('system');
	palette = $state<Palette>({ ...DEFAULT_PALETTE });

	constructor(initial: ThemeChoice, palette: Palette) {
		this.value = initial;
		this.palette = { ...palette };
	}

	/** Applies a mode; when it changes what is on the screen, it opens as a circle from `origin`. */
	apply(choice: ThemeChoice, origin?: RevealOrigin): void {
		const looksTheSame = schemeOf(this.value) === schemeOf(choice);
		this.value = choice;
		revealTheme(looksTheSame ? undefined : origin, () => {
			document.documentElement.dataset.theme = choice;
			document
				.querySelector('meta[name="color-scheme"]')
				?.setAttribute('content', colorSchemeFor(choice));
		});
	}

	applyPalette(palette: Palette): void {
		this.palette = { ...palette };
		const { dataset } = document.documentElement;
		dataset.lightTheme = palette.lightTheme;
		dataset.darkTheme = palette.darkTheme;
	}
}

export function setThemeState(state: ThemeState): ThemeState {
	return setContext(CONTEXT_KEY, state);
}

export function getThemeState(): ThemeState | undefined {
	return getContext<ThemeState | undefined>(CONTEXT_KEY);
}
