<script lang="ts">
	import { EmptyState } from '#lib/components/ui/empty/index.ts';
	import { buttonVariants } from '#lib/components/ui/button/index.ts';
	import ArrowUpToLine from '@lucide/svelte/icons/arrow-up-to-line';
	import FunnelX from '@lucide/svelte/icons/funnel-x';
	import Inbox from '@lucide/svelte/icons/inbox';
	import { t } from '#lib/i18n/index.ts';
	import { goto, invalidate, preloadData } from '$app/navigation';
	import { page } from '$app/state';
	import { tick, untrack, type Snippet } from 'svelte';
	import type { Attachment } from 'svelte/attachments';
	import { flip } from 'svelte/animate';
	import { DURATION, duration, motionFly } from '#lib/motion/index.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import FeedFilterBar from '#lib/components/feed/FeedFilterBar.svelte';
	import NewPostsPill from '#lib/components/feed/NewPostsPill.svelte';
	import PostCard from '#lib/components/feed/PostCard.svelte';
	import ShareComposerDialog, {
		type ShareComposerInitialState
	} from '#lib/components/feed/ShareComposerDialog.svelte';
	import { freshShare } from '#lib/client/fresh-share.svelte.ts';
	import { whenIdle } from '#lib/client/idle.ts';
	import { flyFromComposer } from '#lib/motion/flight.ts';
	import { FeedState } from '#lib/feed/feed-state.svelte.ts';
	import { groupByDay } from '#lib/feed/group-by-day.ts';
	import { packRows } from '#lib/feed/pack-rows.ts';
	import { dayDetail, dayKey, dayLabel, formatTime } from '#lib/format/date.ts';
	import type { SectionListItem } from '#lib/server/sections/service.ts';
	import type { ContentType } from '#lib/types/domain.ts';
	import type { FeedShareItem, FeedSnapshot } from '#lib/types/feed.ts';

	export interface FeedViewData {
		items: FeedShareItem[];
		hasMore: boolean;
		nextCursor: string | null;
		activeType: ContentType | null;
		hasCursorApplied: boolean;
		sections: SectionListItem[];
		user: { id: string; name?: string; role: 'member' | 'admin' };
		todayKey: string;
	}

	interface Props {
		data: FeedViewData;
		basePath: string;
		headingId: string;
		heading: string;
		description?: string | null;
		emptyFiltered: string;
		emptyFilteredReset: string;
		emptyAll: string;
		paginationLabel: string;
		/** Section pages pre-select their own section in the inline composer. */
		presetSectionIds?: string[];
		/** Section scope for the last-visit marker and the new-posts pill; null on the main feed. */
		sectionId?: string | null;
		/**
		 * The home page's board above the filter (izgah-ui-v6.md §18.2). It gets a day's heading id, or
		 * null when none of the listed entries is from that day.
		 */
		board?: Snippet<[dayTarget: (key: string) => string | null]>;
		/** Resources whose picture is already large on the board. */
		shownLarge?: ReadonlySet<string>;
		/** The page's own heading row; without it the heading and the description stand alone. */
		head?: Snippet;
		/** Modules beside the feed; on a narrow page, one row between the board and the feed. */
		side?: Snippet;
	}

	let {
		data,
		basePath,
		headingId,
		heading,
		description = null,
		emptyFiltered,
		emptyFilteredReset,
		emptyAll,
		paginationLabel,
		presetSectionIds = [],
		sectionId = null,
		board,
		shownLarge,
		head,
		side
	}: Props = $props();

	const PAGE_SIZE = 25;
	const DEFERRED_FROM_INDEX = 5;

	const queryKeyOf = () =>
		`${page.url.pathname}|${data.activeType ?? ''}|${page.url.searchParams.get('cursor') ?? ''}`;
	const feed = new FeedState<FeedShareItem>(
		untrack(() => data.items),
		untrack(queryKeyOf),
		PAGE_SIZE
	);

	$effect.pre(() => {
		feed.sync(data.items, queryKeyOf());
	});
	// Another filter or section starts over.
	let loadedKey = untrack(queryKeyOf);
	$effect.pre(() => {
		const key = queryKeyOf();
		if (key !== loadedKey) {
			loadedKey = key;
			generation += 1;
			autoLoads = 0;
		}
	});

	let loadingMore = $state(false);
	let loadMoreFailed = $state(false);
	let liveAnnouncement = $state('');
	let peekItem = $state<FeedShareItem | null>(null);
	let sideHeight = $state(0);
	let composerEl = $state<HTMLElement | null>(null);

	// The reading pane loads on the first preview or when the browser is idle, so it stays out of
	// the first page load (izgah-ui-v6.md §11).
	type PeekModule = typeof import('#lib/components/feed/SidePeekDialog.svelte');
	let peekModule = $state<Promise<PeekModule> | null>(null);
	function loadPeek(): Promise<PeekModule> {
		return (peekModule ??= import('#lib/components/feed/SidePeekDialog.svelte'));
	}
	$effect(() => {
		if (peekItem) {
			void loadPeek();
		}
	});
	$effect(() => whenIdle(() => void loadPeek()));

	const effectiveHasMore = $derived(feed.hasMoreOverride ?? data.hasMore);
	const effectiveNextCursor = $derived(
		feed.nextCursorOverride !== undefined ? feed.nextCursorOverride : data.nextCursor
	);
	const firstImageIndex = $derived(
		feed.items.findIndex((item) => Boolean(item.resource.thumbnailAssetKey))
	);

	// Day groups come from the merged list, so they stay continuous after "Load more"
	// (§8.3). Global indices drive content-visibility and the priority image, because
	// :nth-child restarts in every group.
	const dayGroups = $derived(groupByDay(feed.items, data.todayKey));
	const dayHeadingId = (key: string) => `${headingId}-day-${key}`;
	const dayTarget = $derived.by(() => {
		const listed = new Set(dayGroups.map((group) => group.key));
		return (key: string) => (listed.has(key) ? dayHeadingId(key) : null);
	});
	const indexById = $derived(new Map(feed.items.map((item, index) => [item.id, index])));

	// Last-visit marker (§8.4): read only in the browser, cursor-less first page only.
	const firstPageView = $derived(!data.hasCursorApplied);
	const lastSeenStorageKey = $derived(
		`izgah:lastSeen:${sectionId ? `section:${sectionId}` : 'feed'}`
	);
	let lastSeenAtLoad = $state<string | null>(null);

	$effect(() => {
		if (!firstPageView) {
			return;
		}
		const key = lastSeenStorageKey;
		let stored: string | null;
		try {
			stored = localStorage.getItem(key);
		} catch {
			return;
		}
		const initial = stored && !Number.isNaN(Date.parse(stored)) ? stored : null;
		lastSeenAtLoad = initial;

		// Moves the marker forward to the newest listed post, never backwards.
		const advance = () => {
			const newest = untrack(() => feed.items[0]?.createdAt);
			if (!newest) {
				return;
			}
			try {
				const current = localStorage.getItem(key);
				if (
					!current ||
					Number.isNaN(Date.parse(current)) ||
					Date.parse(newest) > Date.parse(current)
				) {
					localStorage.setItem(key, newest);
				}
			} catch {
				// Storage became unavailable; the marker simply stays where it was.
			}
		};
		if (!initial) {
			// First visit: no marker, only remember where the reader is.
			advance();
		}
		const onVisibility = () => {
			if (document.visibilityState === 'hidden') {
				advance();
			}
		};
		document.addEventListener('visibilitychange', onVisibility);
		window.addEventListener('pagehide', advance);
		return () => {
			advance();
			document.removeEventListener('visibilitychange', onVisibility);
			window.removeEventListener('pagehide', advance);
		};
	});

	const lastSeenMarker = $derived.by(() => {
		if (!firstPageView || !lastSeenAtLoad) {
			return null;
		}
		const lastSeenMs = Date.parse(lastSeenAtLoad);
		const unseen = new Set<string>();
		let firstSeenId: string | null = null;
		for (const item of feed.items) {
			if (Date.parse(item.createdAt) > lastSeenMs) {
				if (item.author.id !== data.user.id) {
					unseen.add(item.id);
				}
			} else if (!firstSeenId) {
				firstSeenId = item.id;
			}
		}
		if (unseen.size === 0 || !firstSeenId) {
			return null;
		}
		const seenDay = dayKey(lastSeenAtLoad);
		const time = formatTime(lastSeenAtLoad);
		const label = seenDay === data.todayKey ? time : `${dayLabel(seenDay, data.todayKey)} ${time}`;
		return { unseen, firstSeenId, label };
	});

	/** Called by the page's `snapshot.capture` (izgah-ui-v2 §8.6). */
	export function captureSnapshot(): FeedSnapshot | null {
		if (feed.appended.length === 0) {
			return null;
		}
		return {
			key: queryKeyOf(),
			appended: feed.appended,
			hasMore: feed.hasMoreOverride,
			nextCursor: feed.nextCursorOverride ?? null,
			scrollY: window.scrollY
		};
	}

	/**
	 * Called by the page's `snapshot.restore` on Back/Forward. Kit restores the scroll position
	 * before the snapshot, while only the first page exists, so it is re-applied afterwards.
	 */
	export async function restoreSnapshot(snapshot: FeedSnapshot): Promise<void> {
		if (snapshot.key !== queryKeyOf() || snapshot.appended.length === 0) {
			return;
		}
		generation += 1;
		feed.restore(snapshot.appended, snapshot.hasMore, snapshot.nextCursor);
		await tick();
		window.scrollTo({ top: snapshot.scrollY });
	}

	async function loadNewPosts(): Promise<void> {
		const before = new Set(feed.items.map((item) => item.id));
		await invalidate('app:feed');
		await tick();
		const fresh = feed.items.filter((item) => !before.has(item.id));
		window.scrollTo({ top: 0 });
		if (fresh[0]) {
			document.getElementById(`share-${fresh[0].id}`)?.focus({ preventScroll: true });
		}
		toasts.announce(
			fresh.length > 0 ? t('feed.loadedNew', { count: fresh.length }) : t('feed.noNew')
		);
	}

	const cleanReturnTo = $derived.by(() => {
		const params = new URLSearchParams(page.url.search);
		params.delete('compose');
		params.delete('edit');
		params.delete('delete');
		const encoded = params.toString();
		return encoded ? `${basePath}?${encoded}` : basePath;
	});
	const resetHref = $derived(
		data.activeType ? `${basePath}?type=${encodeURIComponent(data.activeType)}` : basePath
	);
	const loadMoreHref = $derived.by(() => {
		if (!effectiveNextCursor) {
			return basePath;
		}
		const params = new URLSearchParams();
		if (data.activeType) {
			params.set('type', data.activeType);
		}
		params.set('cursor', effectiveNextCursor);
		return `${basePath}?${params.toString()}`;
	});

	// A failed no-JS share re-renders the page with the createShare result (izgah-ui-v2 §8.1).
	const composerInitialValues = $derived.by((): ShareComposerInitialState | undefined => {
		const raw = page.form as
			| {
					formType?: string;
					errorMessage?: string;
					fieldErrors?: Record<string, string[]>;
					values?: ShareComposerInitialState;
			  }
			| null
			| undefined;
		if (raw?.formType !== 'createShare') {
			return undefined;
		}
		return {
			...raw.values,
			errorMessage: raw.errorMessage,
			fieldErrors: raw.fieldErrors
		};
	});

	// Pending previews: refresh up to 5 times every 3s while the tab is visible (core §6).
	let pollCount = 0;
	let knownPendingIds = new Set<string>();
	const pendingUnfurlIds = $derived(
		feed.items
			.filter(
				(item) =>
					item.resource.unfurlStatus === 'queued' || item.resource.unfurlStatus === 'running'
			)
			.map((item) => item.id)
	);

	$effect(() => {
		const ids = pendingUnfurlIds;
		if (ids.length === 0) {
			knownPendingIds.clear();
			pollCount = 0;
			return;
		}
		if (ids.some((id) => !knownPendingIds.has(id))) {
			knownPendingIds = new Set(ids);
			pollCount = 0;
		}
		if (pollCount >= 5) {
			return;
		}
		let timerId: number | null = null;
		const schedule = () => {
			if (document.visibilityState !== 'visible' || timerId !== null) {
				return;
			}
			timerId = window.setTimeout(() => {
				timerId = null;
				if (document.visibilityState !== 'visible') {
					return;
				}
				pollCount += 1;
				void invalidate('app:feed');
			}, 3000);
		};
		const onVisibility = () => {
			if (document.visibilityState === 'visible') {
				schedule();
			} else if (timerId !== null) {
				window.clearTimeout(timerId);
				timerId = null;
			}
		};
		schedule();
		document.addEventListener('visibilitychange', onVisibility);
		return () => {
			if (timerId !== null) {
				window.clearTimeout(timerId);
			}
			document.removeEventListener('visibilitychange', onVisibility);
		};
	});

	// The viewer's own new share flies from the composer to its place, once (izgah-ui-v6.md §18.4).
	let flownId: string | null = null;
	$effect(() => {
		const id = freshShare.id;
		const composer = composerEl?.firstElementChild;
		if (!id || id === flownId || !indexById.has(id) || !(composer instanceof HTMLElement)) return;
		flownId = id;
		const entry = document.getElementById(`share-${id}`)?.closest('li');
		if (entry) {
			flyFromComposer(entry, composer);
		}
	});

	function focusPost(id: string | undefined): void {
		if (!id) {
			document.getElementById(headingId)?.focus({ preventScroll: true });
			return;
		}
		document.getElementById(`share-${id}`)?.focus();
	}

	function handleShareDeleted(shareId: string): void {
		const index = feed.items.findIndex((item) => item.id === shareId);
		const next = feed.items[index + 1] ?? feed.items[index - 1];
		if (peekItem?.id === shareId) {
			peekItem = null;
		}
		feed.remove(shareId);
		// Move focus off the removed card (F13).
		queueMicrotask(() => focusPost(next?.id));
	}

	/** Docking the pane narrows the page and changes heights above the entry; it stays where it was. */
	function handlePreview(item: FeedShareItem): void {
		const card = document.getElementById(`share-${item.id}`);
		const top = card?.getBoundingClientRect().top;
		const opening = !peekItem;
		peekItem = item;
		if (!opening || !card || top === undefined) return;
		void loadPeek().then(async () => {
			await tick();
			requestAnimationFrame(() => {
				window.scrollBy({ top: card.getBoundingClientRect().top - top, behavior: 'instant' });
			});
		});
	}

	// While the docked reading pane is open, moving focus to another post (j/k, Tab, click) shows
	// that post in the pane (izgah-ui-v4 §3). The modal drawer is unaffected: it holds the focus.
	function handleFeedFocusIn(event: FocusEvent): void {
		if (!peekItem || !document.querySelector('dialog.side-peek-dialog.is-docked[open]')) {
			return;
		}
		const post = (event.target as HTMLElement | null)?.closest?.<HTMLElement>(
			'article[id^="share-"]'
		);
		const id = post?.id.slice('share-'.length);
		if (!id || id === peekItem.id) {
			return;
		}
		const next = feed.items.find((item) => item.id === id);
		if (next) {
			peekItem = next;
		}
	}

	async function handleLoadMore(event: MouseEvent): Promise<void> {
		if (
			event.defaultPrevented ||
			event.button !== 0 ||
			event.metaKey ||
			event.ctrlKey ||
			event.shiftKey ||
			event.altKey ||
			!effectiveNextCursor
		) {
			return;
		}
		event.preventDefault();
		await loadMore(true);
	}

	/**
	 * The next page loads before the reader reaches the end, at most three times in a row
	 * (izgah-ui-v6.md §17.2); then the button takes over, so the end of the page stays reachable.
	 *
	 * States and hand-over adapted from ddoemonn/interior components/interior/load-more.tsx (MIT,
	 * © 2026 ozzy); found via https://21st.dev/@ddoemonn/components/load-more
	 */
	const AUTO_LOADS = 3;
	let autoLoads = 0;
	/** Grows when the list is replaced while a page is on its way, so that page is dropped. */
	let generation = 0;

	const loadAhead: Attachment<HTMLElement> = (node) => {
		const observer = new IntersectionObserver(
			async (entries) => {
				const inReach = entries.at(-1)?.isIntersecting;
				if (!inReach || autoLoads >= AUTO_LOADS || loadingMore || loadMoreFailed) return;
				autoLoads += 1;
				await loadMore(false);
				// An observer only reports a change. A page that ends within reach again changes nothing,
				// so the end is observed afresh.
				observer.unobserve(node);
				if (node.isConnected) observer.observe(node);
			},
			{ rootMargin: '0px 0px 600px' }
		);
		observer.observe(node);
		return () => observer.disconnect();
	};

	async function loadMore(moveFocus: boolean): Promise<void> {
		if (loadingMore || !effectiveNextCursor) {
			return;
		}
		const targetHref = loadMoreHref;
		const started = generation;
		loadingMore = true;
		loadMoreFailed = false;
		try {
			const result = await preloadData(targetHref);
			if (started !== generation) {
				return;
			}
			// SvelteKit 3 reports a failed load as an error result rather than a loaded 5xx.
			if (result.type === 'error' || (result.type === 'loaded' && result.status >= 500)) {
				// Keep the reader in place instead of replacing the feed with an error page.
				loadMoreFailed = true;
				return;
			}
			if (result.type === 'loaded' && result.status === 200 && result.data) {
				const loaded = result.data as {
					items?: FeedShareItem[];
					hasMore?: boolean;
					nextCursor?: string | null;
				};
				const incoming = loaded.items ?? [];
				// Snapshot ids before appending: afterwards every incoming item is present, so a
				// duplicate carried over from the first page would otherwise steal focus.
				const knownIds = new Set(feed.items.map((entry) => entry.id));
				const firstNew = incoming.find((item) => !knownIds.has(item.id));
				const added = feed.append(incoming, Boolean(loaded.hasMore), loaded.nextCursor ?? null);
				liveAnnouncement = added > 0 ? t('feed.loadedMore', { count: added }) : t('feed.noNewDot');
				// Keep keyboard users in place: focus the first newly loaded post (F13).
				if (moveFocus && added > 0 && firstNew) {
					queueMicrotask(() => focusPost(firstNew.id));
				}
				return;
			}
			if (moveFocus) {
				await goto(targetHref);
			} else {
				loadMoreFailed = true;
			}
		} catch {
			loadMoreFailed = true;
		} finally {
			loadingMore = false;
		}
	}
</script>

{#snippet stream()}
	<FeedFilterBar {basePath} activeType={data.activeType} />

	<p class="visually-hidden" aria-live="polite">{liveAnnouncement}</p>

	<NewPostsPill
		enabled={firstPageView}
		{sectionId}
		type={data.activeType}
		newestId={feed.items[0]?.id ?? null}
		onLoad={loadNewPosts}
	/>

	{#if feed.items.length === 0}
		{#if data.activeType}
			<EmptyState class="mt-2" icon={FunnelX} title={emptyFiltered}>
				{#snippet action()}
					<a href={basePath} class={buttonVariants({ variant: 'outline', size: 'sm' })}>
						{emptyFilteredReset}
					</a>
				{/snippet}
			</EmptyState>
		{:else if data.hasCursorApplied}
			<EmptyState class="mt-2" icon={ArrowUpToLine} title={t('feed.noOlder')}>
				{#snippet action()}
					<a href={resetHref} class={buttonVariants({ variant: 'outline', size: 'sm' })}>
						{t('feed.backToTop')}
					</a>
				{/snippet}
			</EmptyState>
		{:else}
			<EmptyState class="mt-2" icon={Inbox} title={emptyAll} />
		{/if}
	{:else}
		{#each dayGroups as group (group.key)}
			{@const forms = packRows(group.items, lastSeenMarker?.firstSeenId, shownLarge)}
			<section class="day-group" aria-labelledby={dayHeadingId(group.key)}>
				<div class="day-row">
					<h2 id={dayHeadingId(group.key)} class="day-heading" tabindex="-1">
						{group.label}
						{#if dayDetail(group.key, data.todayKey)}
							<span class="day-date">{dayDetail(group.key, data.todayKey)}</span>
						{/if}
					</h2>
					<span class="day-count">{t('feed.dayCount', { count: group.items.length })}</span>
				</div>
				<ol class="feed-list" role="list">
					{#each group.items as item (item.id)}
						{@const index = indexById.get(item.id) ?? 0}
						{@const firstSeen = lastSeenMarker?.firstSeenId === item.id}
						<li
							data-form={forms.get(item.id)}
							class:is-deferred={index >= DEFERRED_FROM_INDEX}
							class:is-first-seen={firstSeen}
							in:motionFly={{ y: -8 }}
							animate:flip={{ duration: duration(DURATION.base) }}
						>
							{#if firstSeen && lastSeenMarker}
								<p class="last-seen-label">
									<span aria-hidden="true">
										{t('feed.lastVisit', { time: lastSeenMarker.label })}
									</span>
									<span class="visually-hidden">{t('feed.lastVisitSr')}</span>
								</p>
							{/if}
							<PostCard
								{item}
								form={forms.get(item.id)}
								sections={data.sections}
								currentUserId={data.user.id}
								isAdmin={data.user.role === 'admin'}
								actionBase={basePath}
								returnTo={cleanReturnTo}
								priorityImage={!board && index === firstImageIndex}
								unseen={lastSeenMarker?.unseen.has(item.id) ?? false}
								selected={peekItem?.id === item.id}
								onDeleted={handleShareDeleted}
								onPreview={handlePreview}
							/>
						</li>
					{/each}
				</ol>
			</section>
		{/each}
	{/if}

	{#if data.hasCursorApplied || (effectiveHasMore && effectiveNextCursor)}
		<nav class="pagination-bar" aria-label={paginationLabel} {@attach loadAhead}>
			{#if data.hasCursorApplied}
				<a href={resetHref} class="btn btn-outline">{t('feed.backToTop')}</a>
			{/if}
			{#if effectiveHasMore && effectiveNextCursor}
				<a
					href={loadMoreHref}
					class="btn btn-outline load-more"
					class:is-loading={loadingMore}
					aria-busy={loadingMore}
					data-sveltekit-preload-data="false"
					onclick={handleLoadMore}
				>
					<!-- The three words share one cell, so the button never changes its width. -->
					<span class="load-words">
						<span data-shown={!loadingMore && !loadMoreFailed}>{t('feed.loadMore')}</span>
						<span data-shown={loadingMore}>{t('common.loading')}</span>
						<span data-shown={loadMoreFailed && !loadingMore}>{t('common.retry')}</span>
					</span>
				</a>
			{/if}
		</nav>
		{#if loadMoreFailed}
			<p class="banner banner-error load-more-error" role="alert">
				<span>{t('feed.loadMoreFailed')}</span>
			</p>
		{/if}
	{/if}
{/snippet}

<section class="feed-view" aria-labelledby={headingId} onfocusin={handleFeedFocusIn}>
	<div class="feed-grid" class:has-side={side}>
		{#if head}
			{@render head()}
		{:else}
			<header class="feed-head">
				<h1 id={headingId} tabindex="-1">{heading}</h1>
				{#if description}
					<p class="feed-desc">{description}</p>
				{/if}
			</header>
		{/if}

		<div class="feed-composer" bind:this={composerEl}>
			<ShareComposerDialog
				variant="feed"
				sections={data.sections}
				isAdmin={data.user.role === 'admin'}
				actionUrl={basePath}
				returnTo={cleanReturnTo}
				{presetSectionIds}
				initialValues={composerInitialValues}
			/>
		</div>

		{#if board}
			<div class="feed-board">{@render board(dayTarget)}</div>
		{/if}

		{#if side}
			<aside
				class="feed-side"
				aria-label={t('home.side')}
				bind:clientHeight={sideHeight}
				style:--side-h="{sideHeight}px"
			>
				{@render side()}
			</aside>
		{/if}

		<div class="feed-stream">{@render stream()}</div>
	</div>
</section>

{#if peekModule}
	{#await peekModule then { default: SidePeekDialog }}
		<SidePeekDialog
			item={peekItem}
			onClose={() => {
				peekItem = null;
			}}
			onLike={(resourceId, { liked, count }) =>
				feed.update((item) =>
					item.resource.id === resourceId
						? { ...item, resource: { ...item.resource, likedByViewer: liked, likeCount: count } }
						: item
				)}
		/>
	{/await}
{/if}

<style>
	/* The feed and, on the home page, its board and side modules (izgah-ui-v6.md §18.2). Sizes follow
	   the space the page has, not the viewport: the docked reading pane narrows it. */
	.feed-view {
		container: feed / inline-size;
		inline-size: 100%;
	}

	.feed-grid {
		display: grid;
		grid-template-columns: minmax(0, var(--feed-w));
		justify-content: center;
		gap: 16px 40px;
	}

	.feed-head {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 2px 12px;
	}

	.feed-head h1 {
		font-size: 24px;
		font-weight: 600;
		line-height: 1.15;
		letter-spacing: -0.03em;
	}

	.feed-desc {
		font-size: 13px;
		color: var(--muted-foreground);
	}

	.feed-board,
	.feed-stream {
		min-inline-size: 0;
	}

	.feed-composer {
		position: relative;
	}

	/* Left behind by a new share on its way down (motion/flight.ts). */
	.feed-composer :global(.share-trail) {
		position: absolute;
		inset-block-start: 100%;
		inset-inline-start: 28px;
		z-index: 5;
		inline-size: 2px;
		background: var(--primary);
		border-radius: 1px;
		pointer-events: none;
	}

	.feed-stream {
		padding-block-start: 8px;
	}

	/* Beside the feed: the column scrolls with the page until its end is in view, then stays. */
	@container feed (width >= 940px) {
		.feed-grid.has-side {
			grid-template-rows: auto auto auto 1fr;
			grid-template-columns: minmax(0, var(--feed-w)) clamp(272px, 27cqi, 320px);
		}

		.has-side > :not(.feed-side) {
			grid-column: 1;
		}

		.feed-side {
			position: sticky;
			inset-block-start: min(
				calc(var(--header-h) + var(--space-5)),
				calc(100dvh - var(--side-h) - var(--space-5))
			);
			display: grid;
			grid-row: 1 / -1;
			grid-column: 2;
			gap: 16px;
			align-self: start;
		}
	}

	/* Narrow: one row that scrolls sideways, edge to edge. */
	@container feed (width < 940px) {
		.feed-side {
			display: flex;
			gap: 12px;
			margin-inline: calc(-1 * var(--gutter));
			padding: 2px var(--gutter) 6px;
			overflow-x: auto;
			overscroll-behavior-x: contain;
			scroll-padding-inline: var(--gutter);
			scroll-snap-type: x proximity;
			scrollbar-width: none;
		}

		.feed-side :global(.side-card) {
			flex: 0 0 min(300px, 84cqi);
			scroll-snap-align: start;
		}

		/* Hidden, not moved, while the pane is docked: the entry being read keeps its place. */
		:global(html:has(dialog.side-peek-dialog.is-docked[open])) .feed-side {
			display: none;
		}
	}

	.day-group + .day-group {
		margin-block-start: var(--space-5);
	}

	.day-row {
		position: sticky;
		inset-block-start: var(--header-h);
		z-index: 5;
		display: flex;
		align-items: center;
		gap: var(--space-3);
		/* Wide enough to cover the edges of the cards that pass below it. */
		margin-inline: -6px;
		padding: var(--space-3) 6px var(--space-2);
		background: var(--background);
	}

	.day-row::after {
		content: '';
		order: 1;
		flex: 1;
		block-size: 1px;
		background: var(--hairline);
	}

	.day-group .day-heading {
		position: static;
		margin: 0;
		padding: 0;
		font-size: 12px;
		font-weight: 500;
		letter-spacing: 0;
		background: none;
		border: 0;
	}

	.day-date {
		margin-inline-start: var(--space-2);
		font-weight: 400;
		color: var(--muted-foreground);
	}

	.day-count {
		order: 2;
		font-size: 12px;
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
	}

	/* Pairs share a row where two cards fit; the list's order is the reading order either way. */
	.feed-view .feed-list {
		--last-seen-h: 26px;
		grid-template-columns: minmax(0, 1fr);
		gap: 16px;
	}

	.feed-list > li {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		grid-template-rows: minmax(0, 1fr);
		min-inline-size: 0;
	}

	.feed-list > li.is-first-seen {
		grid-template-rows: auto minmax(0, 1fr);
	}

	/* Deferred cards: close estimates per form keep the scrollbar steady. */
	.feed-list > li.is-deferred {
		contain-intrinsic-block-size: auto 450px;
	}

	/* An entry settles as it scrolls in (§18.4). The text is readable from the first pixel on. */
	@media (prefers-reduced-motion: no-preference) {
		@supports ((animation-timeline: view()) and (animation-range: entry)) {
			:global(:root:not([data-effects='reduced'])) .feed-list > li {
				animation: feed-settle linear both;
				animation-timeline: view();
				animation-range: entry 0% entry 260px;
			}
		}
	}

	@keyframes feed-settle {
		from {
			/* No fade: an entry can rest at the bottom edge, and its text must stay readable there. */
			transform: translateY(36px) scale(0.97);
		}
	}

	/* First load only: the side modules rise after the board. */
	@media (prefers-reduced-motion: no-preference) {
		:global(:root:not([data-entered], [data-effects='reduced'])) .feed-side > :global(*) {
			animation: izgah-rise 420ms var(--ease-out) 90ms backwards;
		}

		:global(:root:not([data-entered], [data-effects='reduced']))
			.feed-side
			> :global(:nth-child(2)) {
			animation-delay: 150ms;
		}

		:global(:root:not([data-entered], [data-effects='reduced']))
			.feed-side
			> :global(:nth-child(n + 3)) {
			animation-delay: 210ms;
		}
	}

	@container feed (width >= 600px) {
		.feed-view .feed-list {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}

		.feed-list > li:not([data-form='pair']) {
			grid-column: 1 / -1;
		}

		/* The line of the last visit starts a row and runs over both cards of a pair. */
		.feed-list > li.is-first-seen[data-form='pair'] .last-seen-label {
			inline-size: calc(200% + 16px);
		}

		.feed-list > li.is-first-seen[data-form='pair'] + li[data-form='pair'] {
			padding-block-start: var(--last-seen-h);
		}

		.feed-list > li.is-deferred[data-form='split'] {
			contain-intrinsic-block-size: auto 330px;
		}

		.feed-list > li.is-deferred[data-form='lead'] {
			contain-intrinsic-block-size: auto 640px;
		}
	}

	.pagination-bar {
		display: flex;
		flex-wrap: wrap;
		gap: var(--space-3);
		padding-block: var(--space-5);
	}

	.load-more {
		inline-size: 100%;
	}

	.load-words {
		display: grid;
		justify-items: center;
	}

	.load-words > span {
		grid-area: 1 / 1;
		transition: opacity var(--dur-fast) var(--ease);
	}

	.load-words > span[data-shown='false'] {
		visibility: hidden;
		opacity: 0;
	}

	.load-more-error {
		margin-block-end: var(--space-5);
	}

	.load-more.is-loading {
		color: var(--muted-foreground);
		cursor: progress;
	}

	/* j/k reveal posts below the sticky day row as well as the sticky bars. */
	.feed-list :global(.share-card) {
		scroll-margin-block-start: calc(var(--space-7) + var(--space-3));
	}

	.last-seen-label {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		block-size: var(--last-seen-h);
		padding-block-end: 8px;
		font-size: 12px;
		font-weight: 500;
		line-height: 18px;
		color: var(--primary);
	}

	.last-seen-label::after {
		content: '';
		flex: 1;
		block-size: 1px;
		background: color-mix(in oklab, var(--primary) 40%, transparent);
	}

	@media (forced-colors: active) {
		.last-seen-label {
			background: Highlight;
			color: HighlightText;
		}
	}
</style>
