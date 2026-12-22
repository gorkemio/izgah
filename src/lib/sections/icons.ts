/**
 * The icons a section can carry (docs/designs/izgah-ui-v6.md §3.3): Lucide names, one per line, drawn
 * from the sprite that `scripts/build-section-icons.mjs` builds from this list.
 */
export const SECTION_ICONS = [
	'app-window',
	'book-open',
	'bot',
	'briefcase',
	'camera',
	'chart-column',
	'clapperboard',
	'cloud',
	'code',
	'cpu',
	'database',
	'flask-conical',
	'gamepad-2',
	'globe',
	'graduation-cap',
	'headphones',
	'heart',
	'leaf',
	'lightbulb',
	'map',
	'newspaper',
	'palette',
	'rocket',
	'shield',
	'terminal',
	'users',
	'wrench'
] as const;

export type SectionIcon = (typeof SECTION_ICONS)[number];

export function isSectionIcon(value: string | null | undefined): value is SectionIcon {
	return (SECTION_ICONS as readonly (string | null | undefined)[]).includes(value);
}
