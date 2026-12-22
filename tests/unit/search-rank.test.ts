import { describe, expect, it } from 'vitest';
import { matchRank, rankEntries } from '#lib/search/rank.ts';

describe('matchRank', () => {
	it('puts a start above a word start, a part and letters in order', () => {
		expect(matchRank('Frontend', 'front')).toBe(4);
		expect(matchRank('Tüm bölümler', 'bol')).toBe(3);
		expect(matchRank('Frontend', 'tend')).toBe(2);
		expect(matchRank('Tüm bölümler', 'tb')).toBe(1);
		expect(matchRank('Frontend', 'xyz')).toBe(0);
	});

	it('ignores case and accents in both directions', () => {
		expect(matchRank('Arayüz Tasarımı', 'arayuz')).toBe(4);
		expect(matchRank('Arayuz', 'ARAYÜZ')).toBe(4);
		expect(matchRank('Isı haritası', 'ısı')).toBe(4);
	});

	it('does not match single letters or a different first letter by chance', () => {
		expect(matchRank('Backend', 'z')).toBe(0);
		expect(matchRank('Backend', 'ad')).toBe(0);
	});

	it('treats an empty query as a match for everything', () => {
		expect(matchRank('Backend', '  ')).toBe(2);
	});
});

describe('rankEntries', () => {
	const entries = [
		{ name: 'API keys', also: 'token extension' },
		{ name: 'Settings', also: 'theme language' },
		{ name: 'Dark theme', also: 'night' },
		{ name: 'Themes', also: '' }
	];
	const names = (entry: (typeof entries)[number]) => entry;

	it('sorts the best match first and other words last', () => {
		expect(rankEntries(entries, 'theme', names).map(({ entry }) => entry.name)).toEqual([
			'Themes',
			'Dark theme',
			'Settings'
		]);
	});

	it('keeps the given order for equal matches and for no query', () => {
		expect(rankEntries(entries, '', names).map(({ entry }) => entry.name)).toEqual(
			entries.map((entry) => entry.name)
		);
	});
});
