import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import { linkMotif, motifOf, MOTIFS } from '../../src/lib/feed/cini';
import { linkTint, NEUTRAL_TINT, type TintSource } from '../../src/lib/feed/tint';
import { SECTION_ICONS } from '../../src/lib/sections/icons';

const source = (overrides: Partial<TintSource>): TintSource => ({
	domain: 'example.com',
	media: { kind: 'cover', accent: null },
	site: { iconKey: null, accent: null },
	owner: null,
	...overrides
});

describe('how a link looks (izgah-ui-v6.md §18.3)', () => {
	it('gives every domain one of the motifs, spread over the whole family', () => {
		const counts = new Map<string, number>(MOTIFS.map((motif) => [motif, 0]));
		for (let index = 0; index < 800; index += 1) {
			const motif = motifOf(`site-${index}.example`);
			expect(MOTIFS).toContain(motif);
			counts.set(motif, counts.get(motif)! + 1);
		}
		for (const count of counts.values()) {
			expect(count).toBeGreaterThan(50);
		}
		expect(motifOf('Example.com')).toBe(motifOf('example.com'));
	});

	it('tells repositories of different owners apart', () => {
		const repo = (owner: string) =>
			linkMotif({
				domain: 'github.com',
				contentType: 'repo',
				canonicalUrl: `https://github.com/${owner}/kit`
			});
		expect(
			new Set(['sveltejs', 'ollama', 'astral-sh', 'vercel', 'denoland'].map(repo)).size
		).toBeGreaterThan(1);
		expect(repo('sveltejs')).toBe(motifOf('github.com/sveltejs'));
	});

	it('defines a shape for every motif and a symbol for every section icon', () => {
		const css = fs.readFileSync(path.resolve('src/lib/styles/components.css'), 'utf8');
		for (const motif of MOTIFS) {
			expect(css).toContain(`[data-motif='${motif}']`);
		}
		const sprite = fs.readFileSync(path.resolve('src/lib/sections/icons.svg'), 'utf8');
		for (const icon of SECTION_ICONS) {
			expect(sprite).toContain(`<symbol id="${icon}"`);
		}
	});

	it('takes the colour of what the reader sees', () => {
		const picture = { h: 250, c: 0.09 };
		const site = { h: 30, c: 0.12 };
		expect(linkTint(source({ media: { kind: 'cover', accent: picture } }))).toBe(
			'oklch(0.6 0.09 250)'
		);
		// A grey cover falls back to its site; a grey video does not, as its site hosts everybody.
		expect(linkTint(source({ site: { iconKey: 'a', accent: site } }))).toBe('oklch(0.6 0.12 30)');
		expect(
			linkTint(
				source({ media: { kind: 'video', accent: null }, site: { iconKey: 'a', accent: site } })
			)
		).toBe(NEUTRAL_TINT);
		expect(
			linkTint(source({ media: { kind: 'repo', accent: picture }, owner: { accent: site } }))
		).toBe('oklch(0.6 0.12 30)');
		// No picture: a monochrome icon stays neutral, a missing one gives the domain a tone.
		expect(
			linkTint(
				source({
					media: { kind: 'tile-icon', accent: null },
					site: { iconKey: 'a', accent: null }
				})
			)
		).toBe(NEUTRAL_TINT);
		expect(linkTint(source({ media: { kind: 'tile-monogram', accent: null } }))).toMatch(
			/^var\(--avatar-[1-8]\)$/
		);
	});
});
