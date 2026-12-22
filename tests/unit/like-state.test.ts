import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('$app/navigation', () => ({ goto: vi.fn() }));

import { LikeState, withLike } from '../../src/lib/client/like.svelte';
import { toasts } from '../../src/lib/client/toast.svelte';

type Submit = LikeState['submit'];
type Finish = (event: { result: unknown }) => Promise<void>;

/** A like form without a page: every tap is a submit, every kept answer is given by hand. */
function setup(server = { liked: false, count: 3 }) {
	const sent: string[] = [];
	const answers: Finish[] = [];
	const like = new LikeState(() => server);
	const form = { isConnected: true, querySelector: () => null, requestSubmit: () => tap() };
	function tap(): void {
		let cancelled = false;
		const formData = new FormData();
		const finish = like.submit({
			cancel: () => (cancelled = true),
			formData,
			formElement: form
		} as unknown as Parameters<Submit>[0]);
		if (!cancelled) {
			sent.push(String(formData.get('liked')));
			answers.push(finish as unknown as Finish);
		}
	}
	const answer = (liked: boolean, likeCount: number) =>
		answers.shift()!({ result: { type: 'success', data: { liked, likeCount } } });
	return { like, tap, sent, answers, answer };
}

describe('withLike', () => {
	it('counts a like once and never below zero', () => {
		expect(withLike({ liked: false, count: 3 }, true)).toEqual({ liked: true, count: 4 });
		expect(withLike({ liked: true, count: 3 }, true)).toEqual({ liked: true, count: 3 });
		expect(withLike({ liked: true, count: 0 }, false)).toEqual({ liked: false, count: 0 });
	});
});

describe('LikeState', () => {
	beforeEach(() => {
		for (const { id } of toasts.items) {
			toasts.dismiss(id);
		}
	});

	it('shows a tap at once and keeps what the server says', async () => {
		const { like, tap, sent, answer } = setup();
		tap();
		expect(like.current).toEqual({ liked: true, count: 4 });
		expect(sent).toEqual(['true']);
		await answer(true, 7);
		expect(like.current).toEqual({ liked: true, count: 7 });
	});

	it('sends nothing more when the taps end where the request already goes', async () => {
		const { like, tap, sent, answer } = setup();
		tap();
		tap();
		tap();
		expect(sent).toEqual(['true']);
		await answer(true, 4);
		expect(sent).toEqual(['true']);
		expect(like.current).toEqual({ liked: true, count: 4 });
	});

	it('sends the last wish once when it differs from the request', async () => {
		const { like, tap, sent, answer } = setup();
		tap();
		tap();
		expect(like.current).toEqual({ liked: false, count: 3 });
		await answer(true, 4);
		expect(sent).toEqual(['true', 'false']);
		expect(like.current).toEqual({ liked: false, count: 3 });
		await answer(false, 3);
		expect(like.current).toEqual({ liked: false, count: 3 });
	});

	it('goes back to what was confirmed when the request fails', async () => {
		const { like, tap, answers } = setup();
		tap();
		await answers.shift()!({ result: { type: 'error', error: new Error('offline') } });
		expect(like.current).toEqual({ liked: false, count: 3 });
		expect(toasts.items.at(-1)?.tone).toBe('error');
	});
});
