<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { formatWhen } from '#lib/format/date.ts';
	import MemberAvatar from '#lib/components/member/MemberAvatar.svelte';
	import { contentTypeLabel } from '#lib/types/feed.ts';
	import { pickTitle, type CuratorPickStrip } from '#lib/types/picks.ts';
	import Award from '@lucide/svelte/icons/award';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import PickSiteIcon from './PickSiteIcon.svelte';
	import PickThumb from './PickThumb.svelte';

	/**
	 * The newest curator picks above the main feed (docs/designs/izgah-curator-picks.md §2.4): the
	 * lead pick with its note, then two more as one-line links. Admins see a hint while there are
	 * none; members see nothing.
	 */
	interface Props {
		picks: CuratorPickStrip;
		isAdmin: boolean;
	}

	let { picks, isAdmin }: Props = $props();

	const lead = $derived(picks.items[0] ?? null);
	const rest = $derived(picks.items.slice(1));
</script>

{#if lead}
	<section
		class="picks-strip mb-6 grid gap-4 rounded-xl border bg-card p-4 shadow-sm sm:p-5"
		aria-labelledby="picks-strip-heading"
	>
		<header class="flex items-center justify-between gap-3">
			<h2
				id="picks-strip-heading"
				class="flex items-center gap-2 text-[13px] font-semibold tracking-[-0.005em]"
			>
				<Award class="size-4 text-primary" aria-hidden="true" />
				{t('picks.title')}
			</h2>
			<a
				href="/picks"
				class="picks-strip-all inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[12.5px] text-muted-foreground no-underline transition-colors hover:bg-accent hover:text-foreground"
			>
				{t('picks.viewAll')}
				<span class="text-primary tabular-nums">{picks.total}</span>
				<ArrowRight class="size-3.5" aria-hidden="true" />
			</a>
		</header>

		<article class="pick-lead flex gap-4" aria-labelledby="pick-lead-title">
			<div class="grid min-w-0 flex-1 content-start gap-1.5">
				<p class="flex min-w-0 items-center gap-1.5 text-[12px] text-muted-foreground">
					<PickSiteIcon domain={lead.resource.domain} assetKey={lead.resource.siteIconAssetKey} />
					<span class="truncate">
						{lead.resource.siteName || lead.resource.domain}
						<span class="opacity-50" aria-hidden="true">·</span>
						{contentTypeLabel(lead.resource.contentType)}
					</span>
				</p>
				<h3
					id="pick-lead-title"
					class="text-[16px] leading-snug font-semibold tracking-[-0.012em] text-balance"
				>
					<a
						href={lead.resource.canonicalUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="content-link text-foreground no-underline decoration-1 underline-offset-2 visited:text-visited hover:underline"
					>
						{pickTitle(lead.resource)}
					</a>
				</h3>
				{#if lead.note}
					<blockquote
						class="pick-note text-[14px] leading-relaxed text-pretty text-foreground/85 italic"
					>
						{lead.note}
					</blockquote>
				{:else if lead.resource.description}
					<p class="line-clamp-2 text-[13px] leading-snug text-muted-foreground">
						{lead.resource.description}
					</p>
				{/if}
				<div class="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[12.5px]">
					<span class="inline-flex min-w-0 items-center gap-2 text-muted-foreground">
						<MemberAvatar
							id={lead.curator.id}
							name={lead.curator.name}
							avatarAssetKey={lead.curator.avatarAssetKey}
							class="size-5 text-[9px]"
						/>
						<span class="truncate">
							{t('picks.pickedBy', { name: lead.curator.name })}
							<span class="opacity-50" aria-hidden="true">·</span>
							<time datetime={lead.createdAt}>{formatWhen(lead.createdAt)}</time>
						</span>
					</span>
					<a
						href="/resources/{lead.resource.id}#comments"
						class="pick-discussion inline-flex items-center gap-1 rounded-md px-1 text-muted-foreground no-underline transition-colors hover:bg-accent hover:text-foreground"
						aria-label={t('comment.countLabel', {
							count: lead.resource.commentCount,
							title: pickTitle(lead.resource)
						})}
					>
						<MessageCircle class="size-[14px]" aria-hidden="true" />
						<span class="tabular-nums">{lead.resource.commentCount}</span>
					</a>
				</div>
			</div>
			<PickThumb
				assetKey={lead.resource.thumbnailAssetKey}
				width={lead.resource.thumbnailWidth}
				height={lead.resource.thumbnailHeight}
				class="w-28 max-sm:hidden sm:w-40"
			/>
		</article>

		{#if rest.length > 0}
			<ol class="pick-rest grid gap-px border-t border-hairline pt-2" role="list">
				{#each rest as pick (pick.id)}
					<li class="flex min-w-0 items-center gap-2 py-1.5">
						<PickSiteIcon domain={pick.resource.domain} assetKey={pick.resource.siteIconAssetKey} />
						<a
							href={pick.resource.canonicalUrl}
							target="_blank"
							rel="noopener noreferrer"
							class="content-link min-w-0 truncate text-[13.5px] font-medium text-foreground no-underline decoration-1 underline-offset-2 visited:text-visited hover:underline"
						>
							{pickTitle(pick.resource)}
						</a>
						<span class="ml-auto shrink-0 text-[12px] text-muted-foreground max-sm:hidden">
							{t('picks.pickedBy', { name: pick.curator.name })}
						</span>
					</li>
				{/each}
			</ol>
		{/if}
	</section>
{:else if isAdmin}
	<aside
		class="picks-empty mb-6 flex items-start gap-3 rounded-xl border border-dashed p-4 text-[13px] text-muted-foreground"
		aria-label={t('picks.title')}
	>
		<Award class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
		<p>{t('picks.emptyAdmin')}</p>
	</aside>
{/if}
