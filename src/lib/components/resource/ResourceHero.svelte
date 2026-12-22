<!--
  A link at full size (docs/designs/izgah-ui-v6.md §8): its picture on a mat in its own colour, then
  the facts, the title, the abstract, the labelled machine summary and one row of actions. Picture and
  text stand side by side where there is room; the reading pane shows the same component, stacked and
  with an h2.
-->
<script lang="ts">
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import Heart from '@lucide/svelte/icons/heart';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Sparkles from '@lucide/svelte/icons/sparkles';
	import { enhance } from '$app/forms';
	import { LikeState, type LikeSnapshot } from '#lib/client/like.svelte.ts';
	import LinkCover from '#lib/components/media/LinkCover.svelte';
	import SiteIcon from '#lib/components/media/SiteIcon.svelte';
	import CoverZoom from './CoverZoom.svelte';
	import { buttonVariants } from '#lib/components/ui/button/index.ts';
	import CopyButton from '#lib/components/ui/CopyButton.svelte';
	import { linkTint } from '#lib/feed/tint.ts';
	import { kunyeCase, resourceFacts } from '#lib/format/kunye.ts';
	import { linkTitle } from '#lib/format/title.ts';
	import { t } from '#lib/i18n/index.ts';
	import NumberRoll from '#lib/motion/NumberRoll.svelte';
	import { tilt } from '#lib/motion/pointer.ts';
	import type { FeedResource } from '#lib/types/feed.ts';

	interface Props {
		resource: FeedResource & { likedByViewer?: boolean };
		originalShareDeleted?: boolean;
		/** Labelled machine summary (docs/designs/izgah-smart-capture.md §10). */
		aiSummary?: string | null;
		/** The resource page uses an h1; the reading pane sits under the feed's h1. */
		headingLevel?: 1 | 2;
		titleId?: string;
		/** Where the like action lives: '' on the resource page, '/' from the reading pane. */
		actionBase?: string;
		/** Where "comments" leads. */
		commentsHref?: string;
		/** Hears a confirmed like, so the card behind the reading pane follows. */
		onLike?: (answer: LikeSnapshot) => void;
	}

	let {
		resource,
		originalShareDeleted = false,
		aiSummary = null,
		headingLevel = 1,
		titleId,
		actionBase = '',
		commentsHref = '#comments',
		onLike
	}: Props = $props();

	const facts = $derived(resourceFacts(resource));
	const like = new LikeState(
		() => ({ liked: Boolean(resource.likedByViewer), count: resource.likeCount }),
		(answer) => onLike?.(answer)
	);
	const liked = $derived(like.current.liked);
	const likeCount = $derived(like.current.count);
</script>

<article
	class="resource-hero tint-surface"
	data-resource-id={resource.id}
	style:--tint={linkTint(resource)}
>
	<div class="hero-mat">
		<div class="hero-picture" data-link-cover {@attach tilt(3)}>
			<LinkCover {resource} sizes="(min-width: 1024px) 620px, 100vw" eager />
			{#if headingLevel === 1 && resource.media.kind === 'cover'}
				<CoverZoom {resource} label={linkTitle(resource)} />
			{/if}
		</div>

		<div class="hero-text">
			<p class="hero-kunye">
				<SiteIcon domain={resource.domain} assetKey={resource.siteIconAssetKey ?? null} />
				<span>
					{facts.join(' · ')}
					{#if originalShareDeleted}
						<span class="hero-deleted italic">· {kunyeCase(t('resource.originalDeleted'))}</span>
					{/if}
				</span>
			</p>
			<svelte:element
				this={headingLevel === 1 ? 'h1' : 'h2'}
				id={titleId}
				tabindex="-1"
				data-link-title
				class="resource-title"
			>
				{linkTitle(resource)}
			</svelte:element>

			{#if resource.description}
				<p class="resource-description">{resource.description}</p>
			{/if}

			{#if aiSummary}
				<div class="ai-summary">
					<span class="ai-summary-label">
						<Sparkles class="size-3.5" aria-hidden="true" />
						{t('resource.aiSummary')}
					</span>
					<p>{aiSummary}</p>
				</div>
			{/if}

			<div class="hero-actions">
				<a
					href={resource.canonicalUrl}
					target="_blank"
					rel="noopener noreferrer"
					class="external-resource-link {buttonVariants({ variant: 'default' })}"
					aria-label={t('resource.visitLabel', { domain: resource.domain })}
				>
					<ExternalLink aria-hidden="true" />
					<span>{t('resource.visit')}</span>
				</a>
				<form
					method="POST"
					action="{actionBase}?/toggleLike"
					use:enhance={like.submit}
					class="contents"
				>
					<input type="hidden" name="resourceId" value={resource.id} />
					<input type="hidden" name="returnTo" value={`/resources/${resource.id}`} />
					<input type="hidden" name="liked" value={String(!liked)} />
					<button
						type="submit"
						class="hero-like-btn {buttonVariants({ variant: 'outline' })}"
						class:is-liked={liked}
						aria-pressed={liked}
						aria-label={t('common.likeCount', { count: likeCount })}
					>
						<span class="inline-flex" data-heart>
							<Heart class={liked ? 'fill-current' : ''} aria-hidden="true" />
						</span>
						<NumberRoll value={likeCount} decorative />
					</button>
				</form>
				<a
					href={commentsHref}
					class="hero-comment-count {buttonVariants({ variant: 'ghost' })}"
					aria-label={t('common.commentCount', { count: resource.commentCount })}
				>
					<MessageCircle aria-hidden="true" />
					<span>{resource.commentCount}</span>
				</a>
				<CopyButton
					class="hero-copy-btn {buttonVariants({ variant: 'ghost' })}"
					text={resource.canonicalUrl}
					wordClass="hero-copy-word"
					label={t('link.copyLabel', { title: resource.title || resource.domain })}
				/>
			</div>
		</div>
	</div>
</article>

<style>
	.resource-hero {
		container: hero / inline-size;
	}

	.hero-mat {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		padding: 8px;
		background: var(--tint-ground);
		border: 1px solid var(--tint-line);
		border-radius: var(--radius-2xl);
		box-shadow: var(--shadow-sm);
	}

	.hero-picture {
		position: relative;
		perspective: 1100px;
		--cover-radius: calc(var(--radius-2xl) - 8px);
		--plate: 96px;
	}

	.hero-text {
		display: grid;
		align-content: center;
		gap: 12px;
		min-inline-size: 0;
		padding: 18px 12px 12px;
	}

	.hero-kunye {
		display: flex;
		align-items: center;
		gap: 8px;
		min-inline-size: 0;
		font-size: 12.5px;
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
	}

	.resource-title {
		font-size: 22px;
		font-weight: 600;
		line-height: 1.22;
		letter-spacing: -0.022em;
		text-wrap: balance;
		overflow-wrap: anywhere;
		outline: none;
	}

	.resource-description {
		font-size: 15px;
		line-height: 1.6;
		color: var(--muted-foreground);
		text-wrap: pretty;
	}

	.ai-summary {
		display: grid;
		gap: 6px;
		padding: 12px 14px;
		font-size: 14px;
		line-height: 1.6;
		background: color-mix(in oklab, var(--tint-mark) 7%, transparent);
		border-radius: var(--radius-lg);
	}

	.ai-summary-label {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 12px;
		font-weight: 500;
		color: var(--muted-foreground);
	}

	.hero-actions {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 6px;
		padding-block-start: 6px;
		font-variant-numeric: tabular-nums;
	}

	.hero-like-btn.is-liked {
		color: var(--primary);
		border-color: color-mix(in oklab, var(--primary) 40%, transparent);
	}

	/* The row of actions stays one row on phones. */
	@container hero (max-width: 400px) {
		.hero-actions :global(.hero-copy-word) {
			display: none;
		}
	}

	@container hero (min-width: 780px) {
		.hero-mat {
			grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
			align-items: center;
		}

		.hero-text {
			padding: 16px 20px 16px 28px;
		}

		.resource-title {
			font-size: 28px;
		}
	}

	@media (forced-colors: active) {
		.hero-like-btn.is-liked {
			color: Highlight;
			border-color: Highlight;
		}
	}
</style>
