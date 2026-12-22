/*
 * What the command palette lists (docs/designs/izgah-ui-v6.md §7). Built in the component, because
 * every text follows the active locale.
 */
import type { LucideIcon } from '@lucide/svelte';
import Award from '@lucide/svelte/icons/award';
import Keyboard from '@lucide/svelte/icons/keyboard';
import KeyRound from '@lucide/svelte/icons/key-round';
import Monitor from '@lucide/svelte/icons/monitor';
import Moon from '@lucide/svelte/icons/moon';
import Plus from '@lucide/svelte/icons/plus';
import Settings from '@lucide/svelte/icons/settings';
import Shield from '@lucide/svelte/icons/shield';
import Sun from '@lucide/svelte/icons/sun';
import type { ThemeChoice } from '#lib/client/theme.svelte.ts';
import { t } from '#lib/i18n/index.ts';
import type { PopularSite } from '#lib/server/search/popular-sites.ts';
import type { SearchShareItem } from '#lib/server/search/service.ts';
import type { SectionListItem } from '#lib/server/sections/service.ts';

/** What an entry stands for; the row and the preview draw it from this. */
export type EntrySubject =
	| { kind: 'link'; item: SearchShareItem }
	| { kind: 'section'; section: SectionListItem; count: number }
	| { kind: 'site'; site: PopularSite }
	| { kind: 'command'; icon: LucideIcon };

export interface PaletteEntry {
	id: string;
	title: string;
	subtitle?: string;
	shortcut?: string;
	/** Other words the entry is found by, in both languages. */
	keywords?: string;
	subject: EntrySubject;
	run: () => void;
}

export interface PaletteGroup {
	id: string;
	label?: string;
	entries: PaletteEntry[];
}

interface ActionContext {
	isAdmin: boolean;
	theme: ThemeChoice;
	/** Closes the palette, then acts. */
	go: (path: string) => void;
	compose: () => void;
	openHelp: () => void;
	switchTheme: (choice: ThemeChoice) => void;
}

export function paletteActions(context: ActionContext): PaletteEntry[] {
	const action = (
		id: string,
		icon: LucideIcon,
		title: string,
		subtitle: string,
		keywords: string,
		run: () => void,
		shortcut?: string
	): PaletteEntry => ({
		id: `action-${id}`,
		title,
		subtitle,
		keywords,
		shortcut,
		subject: { kind: 'command', icon },
		run
	});

	const themes: [ThemeChoice, PaletteEntry][] = [
		[
			'dark',
			action(
				'theme-dark',
				Moon,
				t('palette.action.dark'),
				t('palette.action.darkSub'),
				'koyu karanlik gece tema dark mod night theme mode',
				() => context.switchTheme('dark')
			)
		],
		[
			'light',
			action(
				'theme-light',
				Sun,
				t('palette.action.light'),
				t('palette.action.lightSub'),
				'acik gunduz tema light mod day theme mode',
				() => context.switchTheme('light')
			)
		],
		[
			'system',
			action(
				'theme-system',
				Monitor,
				t('palette.action.system'),
				t('palette.action.systemSub'),
				'sistem otomatik tema mod system auto theme mode',
				() => context.switchTheme('system')
			)
		]
	];

	return [
		action(
			'compose',
			Plus,
			t('palette.action.compose'),
			t('palette.action.composeSub'),
			'yeni baglanti paylas link ekle new share add',
			context.compose,
			'n'
		),
		action(
			'picks',
			Award,
			t('palette.action.picks'),
			t('palette.action.picksSub'),
			'kurator secimleri seckiler secim curator picks featured',
			() => context.go('/picks')
		),
		action(
			'settings',
			Settings,
			t('palette.action.settings'),
			t('palette.action.settingsSub'),
			'ayarlar gorunum tema palet vurgu parola hesap dil settings appearance theme language password account',
			() => context.go('/settings')
		),
		action(
			'api-keys',
			KeyRound,
			t('palette.action.apiKeys'),
			t('palette.action.apiKeysSub'),
			'api anahtar eklenti token key extension',
			() => context.go('/settings/api-keys')
		),
		...(context.isAdmin
			? [
					action(
						'admin',
						Shield,
						t('palette.action.admin'),
						t('palette.action.adminSub'),
						'yonetim admin uyeler davetler olcumler denetim members invites metrics audit',
						() => context.go('/admin/users')
					)
				]
			: []),
		...themes.filter(([choice]) => choice !== context.theme).map(([, entry]) => entry),
		action(
			'help',
			Keyboard,
			t('palette.action.help'),
			t('palette.action.helpSub'),
			'klavye kisayol yardim keyboard shortcuts help',
			context.openHelp,
			'?'
		)
	];
}
