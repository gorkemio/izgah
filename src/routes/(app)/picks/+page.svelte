<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { pageTitle } from '#lib/instance.ts';
	import { formatWhen } from '#lib/format/date.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import MemberAvatar from '#lib/components/member/MemberAvatar.svelte';
	import PickSiteIcon from '#lib/components/picks/PickSiteIcon.svelte';
	import PickThumb from '#lib/components/picks/PickThumb.svelte';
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

<!-- Curator picks archive (docs/designs/izgah-curator-picks.md §2.4): one card per pick, numbered
     from the oldest, newest first. -->
<section class="picks-page mx-auto grid w-full max-w-[720px] gap-6" aria-labelledby="picks-heading">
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
		<div class="picks-empty grid justify-items-start gap-3 rounded-xl border border-dashed p-6">
			<Award class="size-5 text-muted-foreground" aria-hidden="true" />
			{#if data.hasCursorApplied}
				<p class="text-[15px] font-semibold">{t('picks.emptyOlder')}</p>
				<a class={buttonVariants({ variant: 'outline', size: 'sm' })} href="/picks">
					{t('picks.newest')}
				</a>
			{:else}
				<p class="text-[15px] font-semibold">{t('picks.empty')}</p>
				{#if isAdmin}
					<p class="text-[14px] text-muted-foreground">{t('picks.emptyAdmin')}</p>
				{/if}
			{/if}
		</div>
	{:else}
		<ol class="picks-archive grid grid-cols-[minmax(0,1fr)] gap-3" role="list">
			{#each data.picks as pick, index (pick.id)}
				{@const title = pickTitle(pick.resource)}
				<li
					class="pick-entry grid min-w-0 gap-3 rounded-xl border bg-card p-4 shadow-sm sm:p-5"
					aria-labelledby="pick-{pick.id}-title"
				>
					<div class="flex gap-4">
						<div class="grid min-w-0 flex-1 content-start gap-1.5">
							<p
								class="flex min-w-0 flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[12px] text-muted-foreground"
							>
								<span class="pick-number font-medium text-foreground tabular-nums">
									{t('picks.number', { number: data.firstNumber - index })}
								</span>
								<span class="opacity-50" aria-hidden="true">·</span>
								<PickSiteIcon
									domain={pick.resource.domain}
									assetKey={pick.resource.siteIconAssetKey}
								/>
								<span class="truncate">{pick.resource.siteName || pick.resource.domain}</span>
								<span class="opacity-50" aria-hidden="true">·</span>
								<span>{contentTypeLabel(pick.resource.contentType)}</span>
							</p>
							<h2
								id="pick-{pick.id}-title"
								class="text-[16px] leading-snug font-semibold tracking-[-0.012em] text-balance"
							>
								<a
									href={pick.resource.canonicalUrl}
									target="_blank"
									rel="noopener noreferrer"
									class="content-link text-foreground no-underline decoration-1 underline-offset-2 visited:text-visited hover:underline"
								>
									{title}
								</a>
							</h2>
							{#if pick.note}
								<blockquote
									class="pick-note text-[14px] leading-relaxed text-pretty text-foreground/85 italic"
								>
									{pick.note}
								</blockquote>
							{:else if pick.resource.description}
								<p class="line-clamp-2 text-[13px] leading-snug text-muted-foreground">
									{pick.resource.description}
								</p>
							{/if}
						</div>
						<PickThumb
							assetKey={pick.resource.thumbnailAssetKey}
							width={pick.resource.thumbnailWidth}
							height={pick.resource.thumbnailHeight}
							class="w-24 sm:w-32"
						/>
					</div>

					<div
						class="flex flex-wrap items-center gap-x-3 gap-y-2 border-t border-hairline pt-3 text-[12.5px] text-muted-foreground"
					>
						<span class="pick-byline inline-flex min-w-0 items-center gap-2">
							<MemberAvatar
								id={pick.curator.id}
								name={pick.curator.name}
								avatarAssetKey={pick.curator.avatarAssetKey}
								class="size-5 text-[9px]"
							/>
							<span class="truncate">
								{t('picks.pickedBy', { name: pick.curator.name })}
								<span class="opacity-50" aria-hidden="true">·</span>
								<time datetime={pick.createdAt}>{formatWhen(pick.createdAt)}</time>
								{#if pick.sharedBy}
									<span class="opacity-50" aria-hidden="true">·</span>
									{t('picks.sharedBy', { name: pick.sharedBy })}
								{/if}
							</span>
						</span>

						<span class="ml-auto inline-flex items-center gap-1">
							<span
								class="inline-flex items-center gap-1 px-1 tabular-nums"
								title={t('common.likeCount', { count: pick.resource.likeCount })}
							>
								<Heart class="size-[14px]" aria-hidden="true" />
								<span class="sr-only">
									{t('common.likeCount', { count: pick.resource.likeCount })}
								</span>
								<span aria-hidden="true">{pick.resource.likeCount}</span>
							</span>
							<a
								href="/resources/{pick.resource.id}#comments"
								class="pick-discussion inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-muted-foreground no-underline transition-colors hover:bg-accent hover:text-foreground"
								aria-label={t('comment.countLabel', {
									count: pick.resource.commentCount,
									title
								})}
							>
								<MessageCircle class="size-[14px]" aria-hidden="true" />
								<span class="tabular-nums">{pick.resource.commentCount}</span>
								<span class="max-sm:sr-only">{t('picks.discussion')}</span>
							</a>
						</span>

						{#if isAdmin}
							<div class="pick-admin flex w-full flex-wrap gap-2">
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
