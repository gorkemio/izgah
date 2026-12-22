/*
 * The like of one link, shared by its card and its page (docs/designs/izgah-ui-v6.md §17.2). A tap
 * shows at once and the button never waits. While a request is on its way further taps only change
 * what is shown; when it returns, one more request carries the last wish if that differs. A failure
 * brings back what the server last said.
 *
 * The behaviour follows ddoemonn/interior components/interior/like-burst.tsx (MIT, © 2026 ozzy),
 * without its sparks; found via https://21st.dev/@ddoemonn/components/like-burst
 */
import type { SubmitFunction } from '$app/forms';
import { goto } from '$app/navigation';
import { toasts } from '#lib/client/toast.svelte.ts';
import { t } from '#lib/i18n/index.ts';
import { effectsReduced } from '#lib/motion/index.ts';

export interface LikeSnapshot {
	liked: boolean;
	count: number;
}

/** The same link with the like given or taken back. */
export function withLike(from: LikeSnapshot, liked: boolean): LikeSnapshot {
	return from.liked === liked ? from : { liked, count: Math.max(0, from.count + (liked ? 1 : -1)) };
}

/** Create it while a component initialises; `server` reads the state the page was given. */
export class LikeState {
	#server: () => LikeSnapshot;
	#onAnswer: ((answer: LikeSnapshot) => void) | undefined;
	/** What the last answer said, until the page brings newer data. */
	#confirmed = $state.raw<LikeSnapshot | null>(null);
	#wish = $state<boolean | null>(null);
	#sending = false;
	#again = false;

	readonly current = $derived.by((): LikeSnapshot => {
		const known = this.#confirmed ?? this.#server();
		return this.#wish === null ? known : withLike(known, this.#wish);
	});

	/** `onAnswer` hears what the server confirmed, for another place that shows the same link. */
	constructor(server: () => LikeSnapshot, onAnswer?: (answer: LikeSnapshot) => void) {
		this.#server = server;
		this.#onAnswer = onAnswer;
		$effect(() => {
			const { liked, count } = server();
			void [liked, count];
			this.#confirmed = null;
		});
	}

	/** For `use:enhance` on the like form. */
	readonly submit: SubmitFunction = ({ cancel, formData, formElement }) => {
		if (!this.#again) {
			this.#wish = !this.current.liked;
			if (this.#wish) {
				beat(formElement.querySelector('[data-heart]'));
			}
		}
		this.#again = false;
		if (this.#sending) {
			cancel();
			return;
		}
		// The desired state, not "flip": the same request twice changes nothing (F4).
		const sent = this.current.liked;
		formData.set('liked', String(sent));
		this.#sending = true;

		return async ({ result }) => {
			this.#sending = false;
			const answer = result.type === 'success' ? likeFrom(result.data) : null;
			if (answer) {
				this.#confirmed = answer;
				if (this.#wish !== null && this.#wish !== sent && formElement.isConnected) {
					this.#again = true;
					formElement.requestSubmit();
					return;
				}
				this.#wish = null;
				this.#onAnswer?.(answer);
				toasts.announce(answer.liked ? t('like.liked') : t('like.unliked'));
				return;
			}
			this.#wish = null;
			if (result.type === 'redirect') {
				await goto(result.location, { refreshAll: true });
				return;
			}
			toasts.push(t('like.failed'), { tone: 'error' });
		};
	};
}

function likeFrom(data: Record<string, unknown> | undefined): LikeSnapshot | null {
	return typeof data?.liked === 'boolean' && typeof data.likeCount === 'number'
		? { liked: data.liked, count: data.likeCount }
		: null;
}

/** One beat of the heart. */
function beat(heart: Element | null): void {
	if (heart && !effectsReduced()) {
		heart.animate([{ scale: 0.8 }, { scale: 1.28, offset: 0.4 }, { scale: 1 }], {
			duration: 360,
			easing: 'ease-out'
		});
	}
}
