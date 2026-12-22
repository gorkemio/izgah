import { describe, expect, it } from 'vitest';
import { FeedState } from '../../src/lib/feed/feed-state.svelte.ts';

const row = (id: string, minute: number, likes = 0) => ({
	id,
	createdAt: new Date(Date.UTC(2026, 11, 22, 12, 60 - minute)).toISOString(),
	likes
});

describe('FeedState', () => {
	it('keeps a change made in place until newer page data arrives', () => {
		const first = [row('a', 1), row('b', 2)];
		const feed = new FeedState(first, '/', 2);
		feed.append([row('c', 3)], false, null);

		feed.update((item) => (item.id === 'a' || item.id === 'c' ? { ...item, likes: 7 } : item));
		feed.sync(first, '/');
		expect(feed.items.map(({ id, likes }) => `${id}${likes}`)).toEqual(['a7', 'b0', 'c7']);

		feed.sync([row('a', 1, 8), row('b', 2)], '/');
		expect(feed.items.map(({ id, likes }) => `${id}${likes}`)).toEqual(['a8', 'b0', 'c7']);
	});

	it('does not bring back a removed entry from the same page data', () => {
		const first = [row('a', 1), row('b', 2)];
		const feed = new FeedState(first, '/', 25);
		feed.remove('a');
		feed.sync(first, '/');
		expect(feed.items.map(({ id }) => id)).toEqual(['b']);
	});

	it('starts over for another filter', () => {
		const first = [row('a', 1)];
		const feed = new FeedState(first, '/', 25);
		feed.append([row('b', 2)], true, 'next');
		feed.sync(first, '/?type=video');
		expect(feed.items.map(({ id }) => id)).toEqual(['a']);
		expect(feed.hasMoreOverride).toBeNull();
	});
});
