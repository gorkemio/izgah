import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { readTokens, standaloneRoles } from '../../scripts/tokens/build';

/**
 * Contrast of the palettes the browser extensions and izgah.com ship (izgah-ui-v5.md §11, §12): the
 * semantic --color-* roles in light and dark, standard and high contrast. The web app's own tokens
 * are checked in tokens-v5-contrast.test.ts.
 */
function luminance(hex: string): number {
	if (!/^#[0-9a-f]{6}$/i.test(hex)) {
		throw new Error(`expected 6-digit hex color, received "${hex}"`);
	}
	const channels = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255);
	const [r, g, b] = channels.map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
	return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
	const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
	return (hi + 0.05) / (lo + 0.05);
}

const surfaces = ['bg', 'surface-1', 'surface-2'] as const;

const aaTextPairs: Array<[string, string]> = [
	...surfaces.flatMap((surface): Array<[string, string]> => [
		['text', surface],
		['text-secondary', surface],
		['text-muted', surface],
		['danger', surface],
		['link', surface],
		['visited', surface]
	]),
	// Primary buttons are ink with paper text (izgah-ui-v4.md §1).
	['bg', 'text'],
	['on-danger', 'danger'],
	['on-accent', 'accent'],
	['accent-text', 'accent-soft'],
	['highlight-fg', 'highlight-bg'],
	['ok-text', 'ok-soft'],
	['warn-text', 'warn-soft']
];

const aaUiPairs: Array<[string, string]> = surfaces.flatMap((surface): Array<[string, string]> => [
	['line-strong', surface],
	['focus-inner', surface],
	['accent', surface]
]);

const source = readTokens();
const combinations = (['light', 'dark'] as const).flatMap((scheme) =>
	(['default', 'contrast'] as const).map((name) => ({
		label: `${scheme}/${name}`,
		name,
		roles: standaloneRoles(source, scheme, name)
	}))
);

describe('extension and site token contrast (docs/designs/izgah-ui-v5.md §11, §12)', () => {
	for (const { label, roles } of combinations) {
		it.each(aaTextPairs)(`${label}: %s on %s meets WCAG 2.2 AA (>= 4.5:1)`, (fg, bg) => {
			expect(contrast(roles[fg], roles[bg])).toBeGreaterThanOrEqual(4.5);
		});

		it.each(aaUiPairs)(`${label}: %s on %s meets WCAG 2.2 non-text (>= 3:1)`, (fg, bg) => {
			expect(contrast(roles[fg], roles[bg])).toBeGreaterThanOrEqual(3);
		});
	}

	it.each(combinations.filter(({ name }) => name === 'contrast'))(
		'$label: reaches AAA (>= 7:1) text/danger/link, >= 4.5:1 rules, and zero shadows',
		({ roles }) => {
			for (const surface of surfaces) {
				for (const fg of ['text', 'text-secondary', 'text-muted', 'danger', 'link']) {
					expect(contrast(roles[fg], roles[surface]), `${fg} on ${surface}`).toBeGreaterThanOrEqual(
						7
					);
				}
			}
			expect(contrast(roles['on-danger'], roles['danger'])).toBeGreaterThanOrEqual(7);
			expect(contrast(roles['line'], roles['bg'])).toBeGreaterThanOrEqual(4.5);

			expect(roles['shadow-lg']).toBe('none');
		}
	);

	it('removes dialog and popover shadows under prefers-contrast: more and forced-colors: active', () => {
		const css = fs.readFileSync(path.resolve('src/lib/styles/tokens.css'), 'utf8');
		const block =
			/@media \(prefers-contrast: more\), \(forced-colors: active\) \{([\s\S]*?)\n\t\}/.exec(css);
		expect(block).not.toBeNull();
		for (const key of ['--elevation-sm', '--elevation-md', '--elevation-lg', '--elevation-xl']) {
			expect(block![1], key).toContain(`${key}: none;`);
		}
	});
});
