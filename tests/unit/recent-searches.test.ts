import { beforeEach, describe, expect, it, vi } from 'vitest';
import {
	addRecentSearch,
	clearRecentSearches,
	readRecentSearches
} from '#lib/client/recent-searches.ts';

describe('recent searches', () => {
	beforeEach(() => {
		const store = new Map<string, string>();
		vi.stubGlobal('localStorage', {
			getItem: (key: string) => store.get(key) ?? null,
			setItem: (key: string, value: string) => void store.set(key, value),
			removeItem: (key: string) => void store.delete(key)
		});
		return () => vi.unstubAllGlobals();
	});

	it('keeps the last five, newest first, without repeats', () => {
		for (const text of ['one', 'two', 'three', 'four', 'five', 'six', '  TWO ']) {
			addRecentSearch('u1', text);
		}
		expect(readRecentSearches('u1')).toEqual(['TWO', 'six', 'five', 'four', 'three']);
	});

	it('leaves out what is too short to search for', () => {
		addRecentSearch('u1', ' a ');
		expect(readRecentSearches('u1')).toEqual([]);
	});

	it('is apart for every member and can be cleared', () => {
		addRecentSearch('u1', 'svelte');
		addRecentSearch('u2', 'postgres');
		clearRecentSearches('u1');
		expect(readRecentSearches('u1')).toEqual([]);
		expect(readRecentSearches('u2')).toEqual(['postgres']);
	});

	it('survives blocked or broken storage', () => {
		vi.stubGlobal('localStorage', {
			getItem: () => '{not json',
			setItem: () => {
				throw new Error('quota');
			},
			removeItem: () => {
				throw new Error('blocked');
			}
		});
		expect(() => addRecentSearch('u1', 'svelte')).not.toThrow();
		expect(() => clearRecentSearches('u1')).not.toThrow();
		expect(readRecentSearches('u1')).toEqual([]);
	});
});
