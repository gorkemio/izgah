import { describe, expect, it } from 'vitest';
import {
	factsFromJsonLd,
	normalizePublishedAt,
	pageProviderMeta,
	parseIsoDuration,
	repoTopics
} from '../../src/lib/server/unfurl/adapters/page-facts';

describe('page facts (izgah-ui-v6.md §9)', () => {
	it('parses ISO 8601 durations', () => {
		expect(parseIsoDuration('PT4M13S')).toBe(253);
		expect(parseIsoDuration('PT1H')).toBe(3600);
		expect(parseIsoDuration('P1DT1S')).toBe(86401);
		expect(parseIsoDuration('PT')).toBeNull();
		expect(parseIsoDuration('4:13')).toBeNull();
	});

	it('accepts only plausible publication dates', () => {
		expect(normalizePublishedAt('2025-06-01')).toBe('2025-06-01T00:00:00.000Z');
		expect(normalizePublishedAt('2025-06-01T12:00:00+02:00')).toBe('2025-06-01T10:00:00.000Z');
		expect(normalizePublishedAt('1970-01-01')).toBeNull();
		expect(normalizePublishedAt('2999-01-01')).toBeNull();
		expect(normalizePublishedAt('yesterday')).toBeNull();
		expect(normalizePublishedAt(null)).toBeNull();
	});

	it('reads JSON-LD graphs and ignores broken blocks', () => {
		expect(
			factsFromJsonLd([
				'{not json',
				JSON.stringify({
					'@graph': [
						{ '@type': 'WebPage' },
						{
							'@type': ['NewsArticle'],
							datePublished: '2025-02-03T08:00:00Z',
							author: [{ '@type': 'Person', name: 'Deniz Kaya' }]
						}
					]
				}),
				JSON.stringify({ '@type': 'VideoObject', duration: 'PT90S' })
			])
		).toEqual({
			publishedAt: '2025-02-03T08:00:00.000Z',
			authorName: 'Deniz Kaya',
			durationSeconds: 90
		});
	});

	it('prefers meta tags, drops profile URLs and absurd durations, and returns null when empty', () => {
		expect(
			pageProviderMeta({
				imageAlt: '  Kapak  ',
				authorName: 'https://example.com/me',
				durationSeconds: '999999',
				jsonLd: [JSON.stringify({ author: 'Ece' })]
			})
		).toEqual({ imageAlt: 'Kapak', authorName: 'Ece' });
		expect(pageProviderMeta({ durationSeconds: '125' })).toEqual({ durationSeconds: 125 });
		expect(pageProviderMeta({})).toBeNull();
	});

	it('keeps at most four valid repository topics', () => {
		expect(repoTopics(['Svelte', 'web', '', 'a b', 'kit', 'db', 'extra', 3])).toEqual([
			'svelte',
			'web',
			'kit',
			'db'
		]);
		expect(repoTopics(undefined)).toEqual([]);
	});
});
