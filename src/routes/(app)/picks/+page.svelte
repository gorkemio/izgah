<script lang="ts">
	import { EmptyState } from '#lib/components/ui/empty/index.ts';
	import { t } from '#lib/i18n/index.ts';
	import { pageTitle } from '#lib/instance.ts';
	import { formatWhen } from '#lib/format/date.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import MemberAvatar from '#lib/components/member/MemberAvatar.svelte';
	import SiteIcon from '#lib/components/media/SiteIcon.svelte';
	import LinkCover from '#lib/components/media/LinkCover.svelte';
	import { linkTint } from '#lib/feed/tint.ts';
	import { tilt } from '#lib/motion/pointer.ts';
	import { buttonVariants } from '#lib/components/ui/button/index.ts';
	import { contentTypeLabel } from '#lib/types/feed.ts';
	import { pickTitle } from '#lib/types/picks.ts';
	import Award from '@lucide/svelte/icons/award';
	import Heart from '@lucide/svelte/icons/heart';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	const isAdmin = $derived(data.user.role === 'admin');
	let removingId = $state<string | null>(null);

	const handleRemove =
		(resourceId: string): SubmitFunction =>
		() => {
			removingId = resourceId;
			return async ({ result }) => {
				removingId = null;
				if (result.type === 'success') {
					toasts.push(t('picks.removed'), { tone: 'success' });
					await Promise.all([invalidate('app:picks'), invalidate('app:feed')]);
					return;
				}
				const message =
					result.type === 'failure'
						? (result.data as { errorMessage?: string } | undefined)?.errorMessage
						: undefined;
				toasts.push(message ?? t('common.actionFailed'), { tone: 'error' });
			};
		};

	const olderHref = $derived(
		data.nextCursor ? `/picks?cursor=${encodeURIComponent(data.nextCursor)}` : null
	);
	const returnTo = $derived(`${page.url.pathname}${page.url.search}`);
</script>

<svelte:head>
	<title>{pageTitle(t('page.picks'))}</title>
</svelte:head>

<!-- Curator picks (izgah-curator-picks.md §2.4, izgah-ui-v6.md §8): a cover story for the newest, then
     two columns; numbered from the oldest, newest first. -->
<section
	class="picks-page mx-auto grid w-full max-w-[1040px] gap-6"
	aria-labelledby="picks-heading"
>
	<header class="flex flex-wrap items-end justify-between gap-4">
		<div class="grid gap-1">
			<h1
				id="picks-heading"
				tabindex="-1"
				class="flex items-center gap-2.5 text-2xl font-semibold tracking-[-0.02em] outline-none"
			>
				<Award class="size-6 text-primary" aria-hidden="true" />
				{t('picks.title')}
			</h1>
			<p class="max-w-[60ch] text-[14px] text-muted-foreground">{t('picks.lead')}</p>
		</div>
		{#if data.total > 0}
			<p class="picks-total text-[13px] text-muted-foreground tabular-nums">
				{t('picks.total', { count: data.total })}
			</p>
		{/if}
	</header>

	{#if data.picks.length === 0}
		{#if data.hasCursorApplied}
			<EmptyState class="picks-empty" icon={Award} title={t('picks.emptyOlder')}>
				{#snippet action()}
					<a class={buttonVariants({ variant: 'outline', size: 'sm' })} href="/picks">
						{t('picks.newest')}
					</a>
				{/snippet}
			</EmptyState>
		{:else}
			<EmptyState
				class="picks-empty"
				icon={Award}
				title={t('picks.empty')}
				description={isAdmin ? t('picks.emptyAdmin') : undefined}
			/>
		{/if}
	{:else}
		<ol class="picks-archive" role="list">
			{#each data.picks as pick, index (pick.id)}
				{@const title = pickTitle(pick.resource)}
				{@const lead = index === 0 && !data.hasCursorApplied}
				<li
					class="pick-entry tint-surface"
					class:is-lead={lead}
					id="pick-page-{pick.id}"
					data-resource-id={pick.resource.id}
					aria-labelledby="pick-{pick.id}-title"
					style:--tint={linkTint(pick.resource)}
				>
					<a
						href="/resources/{pick.resource.id}"
						class="pick-cover"
						tabindex="-1"
						aria-hidden="true"
						data-link-cover
						{@attach tilt(lead ? 3 : 5)}
					>
						<LinkCover
							resource={pick.resource}
							ratio="1200 / 630"
							sizes={lead ? '(min-width: 1024px) 620px, 100vw' : '(min-width: 760px) 500px, 100vw'}
							eager={index === 0}
						/>
					</a>

					<div class="pick-text">
						<div class="pick-head">
							<p class="pick-number">{t('picks.number', { number: data.firstNumber - index })}</p>
							<p class="pick-facts">
								<SiteIcon domain={pick.resource.domain} assetKey={pick.resource.siteIconAssetKey} />
								<span class="truncate">{pick.resource.siteName || pick.resource.domain}</span>
								<span aria-hidden="true">·</span>
								<span>{contentTypeLabel(pick.resource.contentType)}</span>
							</p>
						</div>
						<h2 id="pick-{pick.id}-title" data-link-title>
							<a
								href={pick.resource.canonicalUrl}
								target="_blank"
								rel="noopener noreferrer"
								class="content-link"
							>
								{title}
							</a>
						</h2>
						{#if pick.note}
							<blockquote class="pick-note">{pick.note}</blockquote>
						{:else if pick.resource.description}
							<p class="pick-description">{pick.resource.description}</p>
						{/if}

						<div class="pick-foot">
							<span class="pick-byline">
								<MemberAvatar
									id={pick.curator.id}
									name={pick.curator.name}
									avatarAssetKey={pick.curator.avatarAssetKey}
									class="size-6 text-[10px]"
								/>
								<span>
									{t('picks.pickedBy', { name: pick.curator.name })}
									<span aria-hidden="true">·</span>
									<time datetime={pick.createdAt}>{formatWhen(pick.createdAt)}</time>
									{#if pick.sharedBy}
										<span aria-hidden="true">·</span>
										{t('picks.sharedBy', { name: pick.sharedBy })}
									{/if}
								</span>
							</span>
						</div>

						<div class="pick-row">
							<span class="pick-counts">
								<span title={t('common.likeCount', { count: pick.resource.likeCount })}>
									<Heart aria-hidden="true" />
									<span class="sr-only">
										{t('common.likeCount', { count: pick.resource.likeCount })}
									</span>
									<span aria-hidden="true">{pick.resource.likeCount}</span>
								</span>
								<a
									href="/resources/{pick.resource.id}#comments"
									class="pick-discussion"
									aria-label={t('comment.countLabel', {
										count: pick.resource.commentCount,
										title
									})}
								>
									<MessageCircle aria-hidden="true" />
									<span>{pick.resource.commentCount}</span>
								</a>
							</span>
							{#if isAdmin}
								<div class="pick-admin">
									<a
										href="/resources/{pick.resource.id}?pick=1#curator-pick"
										class={buttonVariants({ variant: 'outline', size: 'sm' })}
									>
										{t('picks.editNote')}
									</a>
									<form
										method="POST"
										action="?/removePick"
										use:enhance={handleRemove(pick.resource.id)}
									>
										<input type="hidden" name="resourceId" value={pick.resource.id} />
										<input type="hidden" name="returnTo" value={returnTo} />
										<button
											type="submit"
											class={buttonVariants({ variant: 'ghost', size: 'sm' })}
											disabled={removingId === pick.resource.id}
											aria-label="{t('picks.remove')}: {title}"
										>
											{removingId === pick.resource.id ? t('picks.removing') : t('picks.remove')}
										</button>
									</form>
								</div>
							{/if}
						</div>
					</div>
				</li>
			{/each}
		</ol>
	{/if}

	{#if data.hasCursorApplied || olderHref}
		<nav class="flex flex-wrap justify-center gap-2" aria-label={t('picks.pagination')}>
			{#if data.hasCursorApplied}
				<a class={buttonVariants({ variant: 'outline', size: 'sm' })} href="/picks">
					{t('picks.newest')}
				</a>
			{/if}
			{#if olderHref}
				<a class={buttonVariants({ variant: 'outline', size: 'sm' })} href={olderHref}>
					{t('picks.older')}
				</a>
			{/if}
		</nav>
	{/if}
</section>

<style>
	.picks-page {
		container: picks / inline-size;
	}

	.picks-archive {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 20px;
	}

	/* The same mat as the feed's cards (§18.3). */
	.pick-entry {
		display: grid;
		grid-template-rows: auto 1fr;
		min-inline-size: 0;
		padding: 8px;
		background: var(--tint-ground);
		border: 1px solid var(--tint-line);
		border-radius: var(--radius-2xl);
		box-shadow: var(--shadow-sm);
	}

	.pick-cover {
		display: block;
		perspective: 1000px;
		--cover-radius: calc(var(--radius-2xl) - 8px);
	}

	.pick-text {
		position: relative;
		display: grid;
		grid-template-rows: auto auto auto 1fr auto;
		gap: 8px;
		min-inline-size: 0;
		padding: 16px 12px 10px;
	}

	/* The issue number, set large in the link's own colour. */
	.pick-number {
		font-size: 30px;
		font-weight: 600;
		line-height: 1;
		letter-spacing: -0.045em;
		font-variant-numeric: tabular-nums;
		color: var(--tint-mark);
	}

	.pick-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}

	.pick-facts {
		display: flex;
		align-items: center;
		gap: 6px;
		min-inline-size: 0;
		font-size: 12.5px;
		color: var(--muted-foreground);
	}

	h2 {
		font-size: 18px;
		font-weight: 600;
		line-height: 1.3;
		letter-spacing: -0.018em;
		text-wrap: balance;
	}

	h2 a {
		color: var(--foreground);
		text-decoration: none;
	}

	h2 a:visited {
		color: var(--visited);
	}

	h2 a:hover {
		text-decoration: underline;
		text-decoration-thickness: 1px;
		text-underline-offset: 3px;
	}

	.pick-note {
		padding-inline-start: 12px;
		font-size: 15px;
		line-height: 1.55;
		text-wrap: pretty;
		border-inline-start: 2px solid var(--tint-mark);
	}

	.pick-description {
		display: -webkit-box;
		overflow: hidden;
		font-size: 14px;
		line-height: 1.55;
		color: var(--muted-foreground);
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
	}

	.pick-foot {
		align-self: end;
		margin-block-start: 6px;
		font-size: 12.5px;
		color: var(--muted-foreground);
	}

	.pick-row {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		justify-content: space-between;
		gap: 8px 12px;
		min-block-size: 32px;
		font-size: 12.5px;
		color: var(--muted-foreground);
	}

	.pick-byline,
	.pick-counts,
	.pick-counts > * {
		display: inline-flex;
		align-items: center;
		gap: 5px;
	}

	.pick-byline {
		gap: 8px;
		min-inline-size: 0;
	}

	.pick-counts {
		gap: 10px;
		font-variant-numeric: tabular-nums;
	}

	.pick-counts :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}

	.pick-discussion {
		padding: 3px 6px;
		color: inherit;
		text-decoration: none;
		border-radius: var(--radius-md);
	}

	.pick-discussion:hover {
		color: var(--foreground);
		background: color-mix(in oklab, var(--foreground) 7%, transparent);
	}

	.pick-admin {
		display: flex;
		flex-wrap: wrap;
		gap: 6px;
	}

	@container picks (width >= 760px) {
		.picks-archive {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		/* The newest opens the page like a cover story. */
		.pick-entry.is-lead {
			grid-row: auto;
			grid-template-rows: none;
			grid-template-columns: minmax(0, 1.45fr) minmax(0, 1fr);
			grid-column: 1 / -1;
			align-items: center;
		}

		.is-lead .pick-text {
			gap: 12px;
			padding: 16px 24px 16px 30px;
		}

		.is-lead .pick-head {
			display: grid;
			justify-content: start;
			gap: 18px;
		}

		.is-lead .pick-number {
			font-size: 60px;
		}

		.is-lead h2 {
			font-size: 26px;
			line-height: 1.2;
			letter-spacing: -0.026em;
		}

		.is-lead .pick-note {
			font-size: 17px;
		}
	}

	/* The large number drifts against its cover while the page scrolls. */
	@media (prefers-reduced-motion: no-preference) {
		@supports ((animation-timeline: view()) and (animation-range: entry)) {
			:global(:root:not([data-effects='reduced'])) .is-lead .pick-number {
				animation: pick-drift linear both;
				animation-timeline: view();
			}
		}
	}

	@keyframes pick-drift {
		from {
			transform: translateY(10px);
		}

		to {
			transform: translateY(-10px);
		}
	}
</style>
