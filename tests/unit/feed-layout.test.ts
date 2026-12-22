import { describe, expect, it } from 'vitest';
import { packRows, type PackItem } from '../../src/lib/feed/pack-rows';
import { formatDuration, linkTitle, withoutSiteName } from '../../src/lib/format/title';
import type { MediaKind } from '../../src/lib/feed/media-kind';

const entry = (id: string, kind: MediaKind, thumbnailWidth: number | null = null): PackItem => ({
	id,
	resource: { id: `r-${id}`, media: { kind }, thumbnailWidth }
});
const forms = (items: PackItem[], breakBefore?: string) => [
	...packRows(items, breakBefore).values()
];

describe('packRows (izgah-ui-v6.md §18.3)', () => {
	it('leads a day with its first sharp cover and splits the other covers', () => {
		expect(
			forms([entry('a', 'cover', 960), entry('b', 'cover', 1200), entry('c', 'cover', 1200)])
		).toEqual(['split', 'lead', 'split']);
	});

	it('pairs neighbours without a wide picture and gives an odd one its own row at the top', () => {
		expect(
			forms([
				entry('a', 'video', 1120),
				entry('b', 'repo'),
				entry('c', 'thumb', 400),
				entry('d', 'cover', 1200),
				entry('e', 'tile-icon'),
				entry('f', 'tile-monogram')
			])
		).toEqual(['split', 'pair', 'pair', 'lead', 'pair', 'pair']);
	});

	it('keeps the pairs below in place when a new link arrives', () => {
		const items = [entry('a', 'repo'), entry('b', 'repo')];
		expect(forms(items)).toEqual(['pair', 'pair']);
		expect(forms([entry('new', 'video', 1120), ...items])).toEqual(['split', 'pair', 'pair']);
	});

	it('does not lead with a picture that is already large on the board', () => {
		const items = [entry('a', 'cover', 1200), entry('b', 'cover', 1200)];
		expect([...packRows(items, null, new Set(['r-a'])).values()]).toEqual(['split', 'lead']);
	});

	it('starts a row at the last-visit marker', () => {
		const items = [entry('a', 'repo'), entry('b', 'repo'), entry('c', 'repo')];
		expect(forms(items, 'b')).toEqual(['split', 'pair', 'pair']);
		expect(forms(items, 'c')).toEqual(['pair', 'pair', 'split']);
	});
});

describe('linkTitle', () => {
	it('drops the site name a page appends to its title', () => {
		expect(
			withoutSiteName('A Proof | Quanta Magazine', 'Quanta Magazine', 'quantamagazine.org')
		).toBe('A Proof');
		expect(withoutSiteName('Design Systems | 102 | Figma Blog', 'Figma', 'figma.com')).toBe(
			'Design Systems | 102'
		);
		expect(withoutSiteName('INP | web.dev', null, 'web.dev')).toBe('INP');
	});

	it('keeps parts that belong to the title', () => {
		const video = 'Bret Victor - Inventing on Principle';
		expect(withoutSiteName(video, 'YouTube', 'youtube.com')).toBe(video);
		expect(withoutSiteName('Tailwind CSS v4.0', 'Tailwind CSS', 'tailwindcss.com')).toBe(
			'Tailwind CSS v4.0'
		);
		expect(withoutSiteName('Local-first software', 'Ink & Switch', 'inkandswitch.com')).toBe(
			'Local-first software'
		);
	});

	it('falls back to the repository, then to the address', () => {
		const link = {
			title: null,
			siteName: null,
			domain: 'github.com',
			contentType: 'repo' as const
		};
		expect(linkTitle({ ...link, canonicalUrl: 'https://github.com/sveltejs/kit' })).toBe(
			'sveltejs/kit'
		);
		expect(
			linkTitle({ ...link, contentType: 'web', canonicalUrl: 'https://www.example.com/a/b?c=1' })
		).toBe('example.com/a/b?c=1');
	});

	it('formats a video length', () => {
		expect(formatDuration(1634)).toBe('27:14');
		expect(formatDuration(3700)).toBe('1:01:40');
	});
});
