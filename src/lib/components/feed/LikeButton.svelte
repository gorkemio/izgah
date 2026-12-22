<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { enhance } from '$app/forms';
	import { LikeState } from '#lib/client/like.svelte.ts';
	import type { FeedShareItem } from '#lib/types/feed.ts';
	import Heart from '@lucide/svelte/icons/heart';
	import NumberRoll from '#lib/motion/NumberRoll.svelte';

	interface Props {
		item: FeedShareItem;
		actionBase: string;
		returnTo: string;
	}

	let { item, actionBase, returnTo }: Props = $props();

	const like = new LikeState(() => ({
		liked: Boolean(item.resource.likedByViewer),
		count: item.resource.likeCount
	}));
	const liked = $derived(like.current.liked);
	const count = $derived(like.current.count);
	const label = $derived(item.resource.title || item.resource.domain);
</script>

<!-- Like (izgah-ui-v5.md §6): the heart fills with the accent and the count rolls. -->
<form method="POST" action="{actionBase}?/toggleLike" use:enhance={like.submit} class="contents">
	<input type="hidden" name="resourceId" value={item.resource.id} />
	<input type="hidden" name="liked" value={String(!liked)} />
	<input type="hidden" name="returnTo" value={returnTo} />
	<button
		type="submit"
		class="card-stat-btn card-action like-button"
		class:is-liked={liked}
		aria-pressed={liked}
		aria-label={count > 0
			? t('like.label', { count, title: label })
			: t('like.actionLabel', { title: label })}
		data-shortcut="like"
	>
		<span class="inline-flex" data-heart>
			<Heart class="size-[15px] {liked ? 'fill-current' : ''}" aria-hidden="true" />
		</span>
		{#if count > 0}
			<NumberRoll value={count} decorative />
		{:else}
			<span class="max-sm:sr-only">{t('like.action')}</span>
		{/if}
	</button>
</form>

<style>
	.like-button.is-liked {
		color: var(--primary);
	}

	@media (forced-colors: active) {
		.like-button.is-liked {
			color: Highlight;
		}
	}
</style>
