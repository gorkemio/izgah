<script module lang="ts">
	export type { FeedShareAttribution, FeedShareItem, ShareCardFormError } from '#lib/types/feed.ts';
</script>

<!--
  A shared link (docs/designs/izgah-ui-v6.md §18.3). It reads in one order at every size: the link
  (picture, facts, title, description), the person (avatar, name, time, sections, note), the actions.
  The card is a mat around the picture, tinted with the link's own colour.
-->
<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import {
		formatDate,
		formatDateTime,
		formatShortDate,
		formatTime,
		formatWhen
	} from '#lib/format/date.ts';
	import { freshShare } from '#lib/client/fresh-share.svelte.ts';
	import { copyText } from '#lib/client/copy.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import Highlight from '#lib/components/ui/Highlight.svelte';
	import PopoverPanel from '#lib/components/platform/PopoverPanel.svelte';
	import type { SectionListItem } from '#lib/server/sections/service.ts';
	import type { EntryForm } from '#lib/feed/pack-rows.ts';
	import { linkTint } from '#lib/feed/tint.ts';
	import type { FeedShareItem as PostItem } from '#lib/types/feed.ts';
	import { kunyeCase, resourceFacts } from '#lib/format/kunye.ts';
	import { linkTitle } from '#lib/format/title.ts';
	import { tilt } from '#lib/motion/pointer.ts';
	import LikeButton from './LikeButton.svelte';
	import CopyButton from '#lib/components/ui/CopyButton.svelte';
	import Ellipsis from '@lucide/svelte/icons/ellipsis';
	import ExternalLink from '@lucide/svelte/icons/external-link';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import LinkCover from '#lib/components/media/LinkCover.svelte';
	import SiteIcon from '#lib/components/media/SiteIcon.svelte';
	import MemberAvatar from '#lib/components/member/MemberAvatar.svelte';
	import SectionMark from '#lib/components/sections/SectionMark.svelte';
	import ShareSuggestions from './ShareSuggestions.svelte';
	import CuratorBadge from '#lib/components/picks/CuratorBadge.svelte';

	interface Props {
		item: PostItem;
		sections: SectionListItem[];
		currentUserId: string;
		isAdmin: boolean;
		actionBase: string;
		returnTo: string;
		/** Where the picture stands; the feed chooses it per day (feed/pack-rows.ts). */
		form?: EntryForm;
		priorityImage?: boolean;
		/** Called after a successful delete so pages can drop the card from locally appended pages. */
		onDeleted?: (shareId: string) => void;
		/** Opens the reading pane; below its width the link to `/resources/{id}` is followed. */
		onPreview?: (item: PostItem) => void;
		/** Newer than the viewer's last visit (izgah-ui-v2 §8.4). */
		unseen?: boolean;
		/** Shown in the reading pane. */
		selected?: boolean;
		/** Search terms to mark in the note and the title (/search). */
		highlightTerms?: readonly string[];
		/**
		 * Resource page timeline: the resource, its likes and comments are already on the page, so
		 * the link, attribution and resource actions are left out.
		 */
		compact?: boolean;
		/** Shows the day with the time, where no day heading stands above. */
		dated?: boolean;
	}

	let {
		item,
		sections,
		currentUserId,
		isAdmin,
		actionBase,
		returnTo,
		form = 'split',
		priorityImage = false,
		onDeleted,
		onPreview,
		unseen = false,
		selected = false,
		highlightTerms = [],
		compact = false,
		dated = compact
	}: Props = $props();

	let articleEl = $state<HTMLElement | null>(null);

	const isOwner = $derived(currentUserId === item.author.id);
	const canManage = $derived(isOwner || isAdmin);

	// The dialogs load when the menu is about to be used.
	type DialogsModule = typeof import('./ShareDialogs.svelte');
	let dialogs = $state<Promise<DialogsModule> | null>(null);
	let openDialog = $state<'edit' | 'delete' | null>(null);
	function loadDialogs(): void {
		if (canManage) {
			dialogs ??= import('./ShareDialogs.svelte');
		}
	}
	function showDialog(which: 'edit' | 'delete'): void {
		loadDialogs();
		openDialog = which;
	}

	const cardTitleId = $derived(`share-${item.id}-title`);
	const authorId = $derived(`share-${item.id}-author`);
	const noteId = $derived(`share-${item.id}-note`);
	const cardLabel = $derived(item.resource.title || item.resource.domain);
	const resourceHref = $derived(`/resources/${item.resource.id}`);
	const isPendingUnfurl = $derived(
		item.resource.unfurlStatus === 'queued' || item.resource.unfurlStatus === 'running'
	);
	/** A post without a picture is its own text, set large. */
	const isQuote = $derived(
		item.resource.contentType === 'social' && !item.resource.thumbnailAssetKey
	);
	const topics = $derived(
		item.resource.contentType === 'repo'
			? (item.resource.providerMeta?.topics ?? []).slice(0, 3)
			: []
	);

	// The link's own facts, in künye order: site · type · language · stars · author · reading time.
	const metaParts = $derived([
		...resourceFacts(item.resource),
		...(item.resource.readingMinutes && ['article', 'web'].includes(item.resource.contentType)
			? [t('share.readingTime', { count: item.resource.readingMinutes })]
			: [])
	]);

	const coverSizes = $derived(
		form === 'lead'
			? '(min-width: 840px) 744px, calc(100vw - 50px)'
			: '(min-width: 720px) 360px, calc(100vw - 50px)'
	);

	async function copyLink(): Promise<void> {
		// The menu is gone by the time the copy is done, so a toast says it.
		if (await copyText(item.rawUrl)) {
			toasts.push(t('link.copied'), { tone: 'success' });
		} else {
			toasts.push(t('link.copyFailed'), { tone: 'error' });
		}
	}

	let noteEl = $state<HTMLElement | null>(null);
	let noteOverflows = $state(false);
	let noteExpanded = $state(false);

	// "Show more" only when the clamped note actually overflows.
	$effect(() => {
		if (!noteEl) {
			return;
		}
		void item.note;
		noteOverflows = noteEl.scrollHeight > noteEl.clientHeight + 1;
	});

	/** Opens the pane from `minWidth` on; otherwise the link is followed. True when it opened. */
	function openPreview(event: MouseEvent, minWidth: number): boolean {
		if (
			!onPreview ||
			event.defaultPrevented ||
			event.button !== 0 ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey ||
			!window.matchMedia(`(min-width: ${minWidth}px)`).matches
		) {
			return false;
		}
		event.preventDefault();
		onPreview(item);
		return true;
	}

	/** The picture opens the entry: the pane where it docks, otherwise its page (§18.3). */
	function handleCoverClick(event: MouseEvent): void {
		if (openPreview(event, 1280)) {
			articleEl?.focus({ preventScroll: true });
		}
	}

	let menu = $state<ReturnType<typeof PopoverPanel>>();

	/**
	 * A right click beside the links opens the card's own menu at the pointer (izgah-ui-v6.md §17.2).
	 * Links, selected text and touch keep the browser's menu, and so does Shift.
	 */
	function handleContextMenu(event: PointerEvent | MouseEvent): void {
		const target = event.target as Element;
		if (
			event.defaultPrevented ||
			event.shiftKey ||
			('pointerType' in event && event.pointerType === 'touch') ||
			target.closest('a, button, input, textarea, select, form, dialog, [popover]') ||
			!window.getSelection()?.isCollapsed
		) {
			return;
		}
		event.preventDefault();
		loadDialogs();
		const { clientX, clientY } = event;
		const open = () => menu?.openAt(clientX, clientY);
		if (event.buttons === 0) {
			open();
			return;
		}
		// On macOS and Linux the button is still down, and releasing it would dismiss the menu.
		window.addEventListener('pointerup', () => setTimeout(open), { once: true });
	}
</script>

{#snippet sectionLinks()}
	{#each item.sections as section (section.id)}
		<a href="/sections/{section.slug}" class="section-chip">
			<SectionMark {section} size={16} />
			{section.name}
		</a>
	{/each}
{/snippet}

{#snippet badges()}
	{#if unseen}
		<span class="unseen-pill entry-badge">{t('share.new')}</span>
	{/if}
	{#if item.resource.isCuratorPick}
		<CuratorBadge resourceId={item.resource.id} title={cardLabel} />
	{/if}
{/snippet}

<div class="share-card-container">
	<article
		bind:this={articleEl}
		id="share-{item.id}"
		class="share-card tint-surface group/entry focus-visible:halo"
		class:is-unseen={unseen}
		class:is-fresh={freshShare.id === item.id}
		class:is-compact={compact}
		data-form={compact ? undefined : form}
		style:--tint={compact ? undefined : linkTint(item.resource)}
		tabindex="-1"
		aria-current={selected ? 'true' : undefined}
		aria-labelledby={compact ? authorId : `${authorId} ${cardTitleId}`}
		data-share-id={item.id}
		data-post
		data-url={item.rawUrl}
		data-resource-id={item.resource.id}
		oncontextmenu={handleContextMenu}
	>
		{#if !compact}
			<div class="link-attachment" class:is-quote={isQuote}>
				{#if !isQuote}
					<div class="entry-picture" {@attach tilt()}>
						<!-- A second, pointer-only way in; the entry's links carry the names. -->
						<a
							href={resourceHref}
							class="entry-cover"
							data-link-cover
							tabindex="-1"
							aria-hidden="true"
							onclick={handleCoverClick}
						>
							<LinkCover
								resource={item.resource}
								ratio="var(--cover-ratio)"
								sizes={coverSizes}
								eager={priorityImage}
								class="card-thumbnail-frame"
								imgClass="card-thumbnail"
							/>
						</a>
						<div class="entry-badges">{@render badges()}</div>
					</div>
				{/if}
				<div class="entry-text">
					<!-- The facts line in künye order; empty fields are left out (izgah-ui-v5 §5.1). -->
					<div class="kunye">
						<SiteIcon domain={item.resource.domain} assetKey={item.resource.siteIconAssetKey} />
						{#each metaParts as part, index (index)}
							<span>{part}</span>
						{/each}
						{#if item.attribution}
							{#if item.attribution.kind === 'original-deleted'}
								<span class="attribution-notice is-deleted">{t('share.originalDeleted')}</span>
							{:else}
								<a
									class="attribution-notice text-muted-foreground no-underline hover:text-foreground hover:underline"
									href="{resourceHref}#share-{item.attribution.shareId}"
								>
									{t('share.firstShort', {
										name: item.attribution.authorName,
										date: formatShortDate(item.attribution.createdAt)
									})}
								</a>
							{/if}
						{/if}
						{#if !item.isFeedVisible}
							<span class="badge-silent">{kunyeCase(t('share.silent'))}</span>
						{/if}
						{#if isPendingUnfurl}
							<span class="badge-pending">{kunyeCase(t('share.previewPending'))}</span>
						{:else if item.resource.unfurlStatus === 'failed'}
							<span class="badge-failed text-destructive">{t('share.previewFailed')}</span>
						{/if}
						{#if isQuote}{@render badges()}{/if}
					</div>
					<h3 id={cardTitleId} class="attachment-title entry-title">
						<a
							href={item.rawUrl}
							target="_blank"
							rel="noopener noreferrer"
							data-link-title
							class="card-title-link content-link text-foreground no-underline decoration-1 underline-offset-3 visited:text-visited hover:underline"
						>
							<Highlight text={linkTitle(item.resource)} terms={highlightTerms} />
						</a>
					</h3>
					{#if item.resource.description && item.resource.description !== item.resource.title}
						<p class="entry-description">{item.resource.description}</p>
					{/if}
					{#if topics.length > 0}
						<ul class="entry-topics" role="list">
							{#each topics as topic (topic)}<li>{topic}</li>{/each}
						</ul>
					{/if}
				</div>
			</div>
		{/if}

		<div class="entry-share">
			<div class="post-head">
				<MemberAvatar
					id={item.author.id}
					name={item.author.name}
					avatarAssetKey={item.author.avatarAssetKey}
				/>
				<p class="entry-who">
					<strong id={authorId} class="post-author">{item.author.name}</strong>
					<a
						class="post-time"
						href="{resourceHref}#share-{item.id}"
						title={formatDateTime(item.createdAt)}
					>
						<span class="sr-only">
							{t('share.sharedAt', { date: formatDate(item.createdAt) })}
						</span>
						<!-- Under a day's heading the time is enough; the share history has no days. -->
						<time datetime={item.createdAt}>
							{dated ? formatWhen(item.createdAt) : formatTime(item.createdAt)}
						</time>
					</a>
				</p>
				{#if item.sections.length > 0}
					<div class="entry-sections">{@render sectionLinks()}</div>
				{/if}
			</div>

			{#if item.note}
				<div class="post-note-wrap">
					<p
						bind:this={noteEl}
						id={noteId}
						class="post-note card-note"
						class:line-clamp-6={!noteExpanded}
					>
						<Highlight text={item.note} terms={highlightTerms} />
					</p>
					{#if noteOverflows || noteExpanded}
						<button
							type="button"
							class="note-toggle"
							aria-expanded={noteExpanded}
							aria-controls={noteId}
							onclick={() => {
								noteExpanded = !noteExpanded;
							}}
						>
							{noteExpanded ? t('share.showLess') : t('share.showMore')}
						</button>
					{/if}
				</div>
			{/if}

			{#if !compact}
				<div class="card-actions">
					<a
						href="{resourceHref}#comments"
						class="card-discussion-link card-action"
						aria-label={item.resource.commentCount > 0
							? t('comment.countLabel', {
									count: item.resource.commentCount,
									title: cardLabel
								})
							: t('comment.writeLabel', { title: cardLabel })}
						data-shortcut="comments"
					>
						<MessageCircle class="size-4" aria-hidden="true" />
						<span class="tabular-nums">
							{item.resource.commentCount > 0 ? item.resource.commentCount : t('comment.write')}
						</span>
					</a>
					<LikeButton {item} {actionBase} {returnTo} />
					<a
						href={item.rawUrl}
						target="_blank"
						rel="noopener noreferrer"
						class="card-action"
						aria-label={t('share.openLabel', { title: cardLabel })}
					>
						<ExternalLink class="size-4" aria-hidden="true" />
						<span class="action-label">{t('share.open')}</span>
					</a>
					<CopyButton
						class="card-action"
						iconClass="size-4"
						wordClass="action-label"
						text={item.rawUrl}
						label={t('share.copyLabel', { title: cardLabel })}
					/>
					<div
						class="card-menu-wrap"
						role="none"
						onpointerenter={loadDialogs}
						onfocusin={loadDialogs}
					>
						<PopoverPanel
							bind:this={menu}
							triggerLabel={t('share.actions')}
							iconOnly
							triggerClass="card-menu-trigger"
						>
							{#snippet trigger()}
								<Ellipsis class="size-4" aria-hidden="true" />
							{/snippet}
							{#snippet children({ close })}
								<div class="card-menu-list grid min-w-40 gap-px p-1">
									{#if onPreview}
										<a
											href={resourceHref}
											class="card-menu-item"
											aria-label={t('share.peekLabel', { title: cardLabel })}
											data-shortcut="peek"
											onclick={(event) => {
												close();
												openPreview(event, 1024);
											}}
										>
											{t('share.peek')}
										</a>
									{/if}
									<button
										type="button"
										class="card-menu-item"
										onclick={() => {
											close();
											void copyLink();
										}}
									>
										{t('share.copyShort')}
									</button>
									{#if isAdmin}
										<a
											href="{resourceHref}?pick=1#curator-pick"
											class="card-menu-item"
											onclick={() => close()}
										>
											{item.resource.isCuratorPick ? t('picks.menuEdit') : t('picks.menuPick')}
										</a>
									{/if}
									{#if canManage}
										<button
											type="button"
											class="card-menu-item"
											onclick={() => {
												close();
												showDialog('edit');
											}}
										>
											{t('common.edit')}
										</button>
										<button
											type="button"
											class="card-menu-item is-danger"
											onclick={() => {
												close();
												showDialog('delete');
											}}
										>
											{t('common.delete')}
										</button>
									{/if}
								</div>
							{/snippet}
						</PopoverPanel>
					</div>
				</div>

				{#if item.suggestions?.length}
					<ShareSuggestions
						shareId={item.id}
						suggestions={item.suggestions}
						{actionBase}
						{returnTo}
					/>
				{/if}
			{/if}
		</div>
	</article>

	{#if dialogs}
		{#await dialogs then { default: ShareDialogs }}
			<ShareDialogs
				bind:open={openDialog}
				{item}
				{sections}
				{isOwner}
				{isAdmin}
				{actionBase}
				{returnTo}
				{onDeleted}
			/>
		{/await}
	{/if}
</div>

<style>
	.share-card-container {
		block-size: 100%;
	}

	/* The mat: 8 px of the card's own surface around the picture, with concentric corners. */
	.share-card {
		--mat: 8px;
		--cover-ratio: 1200 / 630;
		position: relative;
		display: flex;
		flex-direction: column;
		block-size: 100%;
		padding: var(--mat);
		outline: none;
		background: var(--tint-ground);
		border: 1px solid var(--tint-line);
		border-radius: var(--radius-2xl);
		box-shadow: var(--shadow-sm);
		transition:
			border-color var(--dur-base) var(--ease),
			box-shadow var(--dur-base) var(--ease);
	}

	.share-card:hover {
		border-color: color-mix(in oklab, var(--tint-mark) 45%, var(--hairline));
		box-shadow: var(--shadow-md);
	}

	.share-card[aria-current='true'] {
		border-color: var(--primary);
		box-shadow: 0 0 0 1px var(--primary);
	}

	/* The viewer's own new share briefly takes the accent border (izgah-ui-v5.md §6). */
	.share-card.is-fresh {
		animation: izgah-fresh 2.4s cubic-bezier(0.2, 0, 0, 1) both;
	}

	@keyframes izgah-fresh {
		from {
			border-color: var(--primary);
			box-shadow: 0 0 0 3px color-mix(in oklab, var(--primary) 25%, transparent);
		}
	}

	/* The link ------------------------------------------------------------- */
	.link-attachment {
		display: grid;
		flex: 1;
		align-content: start;
	}

	.entry-picture {
		position: relative;
		perspective: 900px;
	}

	.entry-cover {
		display: block;
		transform-style: preserve-3d;
		border-radius: var(--radius-lg);
	}

	.entry-badges {
		position: absolute;
		inset-block-start: 10px;
		inset-inline-start: 10px;
		display: flex;
		gap: 6px;
	}

	.entry-badge,
	.entry-badges :global(.curator-badge),
	.kunye :global(.curator-badge) {
		display: inline-flex;
		align-items: center;
		gap: 4px;
		block-size: 24px;
		padding-inline: 8px;
		font-size: 12px;
		font-weight: 600;
		line-height: 1;
		border: 0;
		border-radius: 7px;
	}

	.entry-badge {
		color: var(--primary-foreground);
		background: var(--primary);
	}

	.entry-badges :global(.curator-badge) {
		color: var(--foreground);
		background: var(--card);
	}

	.entry-text {
		display: grid;
		align-content: start;
		gap: 6px;
		min-inline-size: 0;
		padding: 14px 10px 4px;
	}

	/* The dots stand in the gaps, so a line never begins or ends with one. */
	.kunye {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 2px 14px;
		overflow-x: clip;
		font-size: 12.5px;
		line-height: 1.4;
		color: var(--muted-foreground);
	}

	.kunye :global(.site-icon) {
		margin-inline-end: -7px;
	}

	.kunye > * {
		position: relative;
	}

	.kunye > * + *::before {
		content: '·';
		position: absolute;
		inset-inline-start: -9px;
		opacity: 0.55;
	}

	.kunye > :nth-child(2)::before,
	.kunye > :global(.curator-badge)::before,
	.kunye > .entry-badge::before {
		content: none;
	}

	.entry-title {
		font-size: 16px;
		font-weight: 600;
		line-height: 1.35;
		letter-spacing: -0.014em;
		text-wrap: balance;
		overflow-wrap: anywhere;
	}

	.entry-description {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		font-size: 13.5px;
		line-height: 1.5;
		color: var(--muted-foreground);
	}

	.entry-topics {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
		margin: 2px 0 0;
		padding: 0;
		list-style: none;
	}

	.entry-topics li {
		padding: 2px 7px;
		font-size: 11.5px;
		color: var(--muted-foreground);
		background: color-mix(in oklab, var(--tint-mark) 12%, transparent);
		border-radius: 5px;
	}

	/* A post without a picture: its text takes the picture's place. */
	.is-quote {
		align-content: stretch;
		background: color-mix(in oklab, var(--tint-mark) 7%, transparent);
		border-radius: var(--radius-lg);
	}

	.is-quote .entry-text {
		align-content: center;
		gap: 12px;
		padding: 24px 20px;
	}

	.is-quote .entry-title {
		font-size: 22px;
		font-weight: 500;
		line-height: 1.3;
		letter-spacing: -0.02em;
	}

	/* The person ---------------------------------------------------------- */
	.entry-share {
		padding: 10px 10px 2px;
	}

	.post-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 8px 10px;
		min-inline-size: 0;
	}

	.entry-who {
		display: flex;
		flex: 1 1 auto;
		align-items: baseline;
		gap: 8px;
		min-inline-size: 0;
		font-size: 13.5px;
		line-height: 1.3;
	}

	.post-author {
		overflow: hidden;
		font-weight: 550;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.post-time {
		font-size: 12.5px;
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
		text-decoration: none;
	}

	.post-time:hover {
		color: var(--foreground);
		text-decoration: underline;
	}

	.entry-sections {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}

	.section-chip {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-block-size: 24px;
		padding-inline: 5px 8px;
		font-size: 12px;
		color: var(--muted-foreground);
		text-decoration: none;
		border-radius: 7px;
		transition:
			background-color var(--dur-fast) var(--ease),
			color var(--dur-fast) var(--ease);
	}

	.section-chip:hover {
		color: var(--foreground);
		background: color-mix(in oklab, var(--foreground) 7%, transparent);
	}

	.post-note-wrap {
		margin-block-start: 8px;
	}

	.post-note {
		font-size: 15px;
		line-height: 1.55;
		letter-spacing: -0.006em;
		text-wrap: pretty;
	}

	.note-toggle {
		margin-block-start: 4px;
		padding: 0;
		font-size: 12.5px;
		font-weight: 500;
		color: var(--muted-foreground);
		background: none;
		border: 0;
		cursor: pointer;
	}

	.note-toggle:hover {
		color: var(--foreground);
	}

	/* The actions --------------------------------------------------------- */
	.card-actions {
		display: flex;
		align-items: center;
		gap: 2px;
		margin: 6px -8px 0;
		font-size: 13px;
	}

	.share-card :global(.card-action) {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-block-size: 32px;
		padding: 0 8px;
		font: inherit;
		color: var(--muted-foreground);
		text-decoration: none;
		background: none;
		border: 0;
		border-radius: var(--radius-md);
		cursor: pointer;
		transition:
			background-color var(--dur-fast) var(--ease),
			color var(--dur-fast) var(--ease),
			scale var(--dur-press) var(--ease);
	}

	.share-card :global(.card-action:hover) {
		color: var(--foreground);
		background: color-mix(in oklab, var(--foreground) 7%, transparent);
	}

	.share-card :global(.card-action:active) {
		scale: 0.97;
	}

	.card-menu-wrap {
		margin-inline-start: auto;
	}

	.card-menu-wrap :global(.card-menu-trigger) {
		display: grid;
		place-items: center;
		min-inline-size: 32px;
		min-block-size: 32px;
		padding: 0;
		color: var(--muted-foreground);
		border: 0;
		border-radius: var(--radius-md);
	}

	.card-menu-wrap :global(.card-menu-trigger:hover) {
		color: var(--foreground);
		background: color-mix(in oklab, var(--foreground) 7%, transparent);
	}

	.card-menu-item {
		display: flex;
		align-items: center;
		inline-size: 100%;
		min-block-size: 32px;
		padding: 0 10px;
		border: 0;
		border-radius: var(--radius-md);
		background: transparent;
		font-size: 13px;
		color: var(--foreground);
		text-align: start;
		text-decoration: none;
		cursor: pointer;
	}

	.card-menu-item:hover {
		background: var(--accent);
	}

	.card-menu-item.is-danger {
		color: var(--destructive);
	}

	/* Forms (feed/pack-rows.ts) -------------------------------------------- */
	.share-card[data-form='pair'] {
		--cover-ratio: 16 / 9;
	}

	@container share-card (width >= 560px) {
		.share-card[data-form='lead'] .entry-text {
			gap: 8px;
			padding: 18px 14px 4px;
		}

		.share-card[data-form='lead'] .entry-title {
			font-size: 24px;
			line-height: 1.22;
			letter-spacing: -0.024em;
		}

		.share-card[data-form='lead'] .entry-description {
			font-size: 15px;
		}

		.share-card[data-form='lead'] .entry-share {
			padding-inline: 14px;
		}

		.share-card[data-form='split'] .link-attachment:not(.is-quote) {
			grid-template-columns: minmax(0, 9fr) minmax(0, 10fr);
			align-items: center;
		}

		.share-card[data-form='split'] .entry-text {
			padding: 6px 12px 6px 18px;
		}

		.share-card[data-form='split'] .is-quote .entry-text {
			padding: 32px 36px;
		}

		.share-card[data-form='split'] .is-quote .entry-title {
			font-size: 28px;
		}

		.share-card[data-form='split'] .entry-title {
			font-size: 18px;
			line-height: 1.3;
		}
	}

	@container share-card (width < 480px) {
		.card-actions :global(.action-label) {
			position: absolute;
			inline-size: 1px;
			block-size: 1px;
			overflow: hidden;
			clip-path: inset(50%);
			white-space: nowrap;
		}
	}

	.is-compact {
		padding: 6px;
		border-radius: var(--radius-xl);
	}

	.is-compact .entry-share {
		padding: 8px 10px 10px;
	}

	@media (forced-colors: active) {
		.share-card {
			border-color: CanvasText;
		}
	}

	@media (pointer: coarse) {
		.share-card :global(.card-action),
		.card-menu-wrap :global(.card-menu-trigger) {
			min-inline-size: 44px;
			min-block-size: 44px;
		}
	}
</style>
