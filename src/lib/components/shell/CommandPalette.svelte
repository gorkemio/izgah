<!--
  ⌘K (docs/designs/izgah-ui-v6.md §7, §17.2): one field over links, sections and actions. It opens and
  answers at once; only the highlight glides, and never while typing. Empty, it offers the last
  searches, the sections and the sites the team links to most. From 1024 px a second column shows
  what the selected row leads to.

  The ranking, the recent searches and the way out of an empty scope follow the behaviour of uibrik's
  command menu, found via https://21st.dev; no code is taken from it.
-->
<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { kunyeCase } from '#lib/format/kunye.ts';
	import { linkTitle } from '#lib/format/title.ts';
	import { contentTypeLabel } from '#lib/types/feed.ts';
	import { tick } from 'svelte';
	import { deserialize } from '$app/forms';
	import { goto } from '$app/navigation';
	import { page } from '$app/state';
	import Award from '@lucide/svelte/icons/award';
	import History from '@lucide/svelte/icons/history';
	import Search from '@lucide/svelte/icons/search';
	import SiteIcon from '#lib/components/media/SiteIcon.svelte';
	import MemberAvatar from '#lib/components/member/MemberAvatar.svelte';
	import SectionMark from '#lib/components/sections/SectionMark.svelte';
	import Highlight from '#lib/components/ui/Highlight.svelte';
	import { Skeleton } from '#lib/components/ui/skeleton/index.ts';
	import {
		addRecentSearch,
		clearRecentSearches,
		readRecentSearches
	} from '#lib/client/recent-searches.ts';
	import { SkeletonGate } from '#lib/client/skeleton-gate.svelte.ts';
	import { originOf } from '#lib/client/theme-reveal.ts';
	import { getThemeState, type ThemeChoice } from '#lib/client/theme.svelte.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { highlightTerms } from '#lib/search/highlight.ts';
	import { rankEntries } from '#lib/search/rank.ts';
	import type { PopularSite } from '#lib/server/search/popular-sites.ts';
	import type { SearchShareItem } from '#lib/server/search/service.ts';
	import type { SectionListItem } from '#lib/server/sections/service.ts';
	import PalettePreview from './PalettePreview.svelte';
	import { paletteActions, type PaletteEntry, type PaletteGroup } from './palette-entries.ts';

	type ScopeId = 'all' | 'links' | 'sections' | 'actions';

	interface Props {
		open?: boolean;
		userId: string;
		sections: SectionListItem[];
		/** Links per section id. */
		sectionCounts: Record<string, number>;
		isAdmin: boolean;
		onCompose: () => void;
		onOpenHelp: () => void;
	}

	let {
		open = $bindable(false),
		userId,
		sections,
		sectionCounts,
		isAdmin,
		onCompose,
		onOpenHelp
	}: Props = $props();

	const MIN_QUERY = 2;
	const DEBOUNCE_MS = 200;
	/** Sections listed before anything is typed. */
	const SECTIONS_SHOWN = 6;
	/** From this rank on (a word of the name starts with the query) an entry stands above the links. */
	const STRONG_RANK = 3;

	const themeState = getThemeState();

	let dialogEl = $state<HTMLDialogElement | null>(null);
	let inputEl = $state<HTMLInputElement | null>(null);
	let highlightEl = $state<HTMLElement | null>(null);
	let query = $state('');
	let scope = $state<ScopeId>('all');
	/** The row the member moved to; without one the first row is selected. */
	let chosenId = $state<string | null>(null);

	let found = $state.raw<{ query: string; items: SearchShareItem[]; total: number } | null>(null);
	let failedQuery = $state<string | null>(null);
	let recent = $state.raw<string[]>([]);
	let sites = $state.raw<PopularSite[]>([]);

	const scopeTabs: ReadonlyArray<{ id: ScopeId; label: string }> = [
		{ id: 'all', label: t('palette.scope.all') },
		{ id: 'links', label: t('palette.scope.links') },
		{ id: 'sections', label: t('palette.scope.sections') },
		{ id: 'actions', label: t('palette.scope.actions') }
	];

	const trimmedQuery = $derived(query.trim());
	const terms = $derived(highlightTerms(trimmedQuery));
	const searchesLinks = $derived(
		(scope === 'all' || scope === 'links') && trimmedQuery.length >= MIN_QUERY
	);
	const fetchError = $derived(searchesLinks && failedQuery === trimmedQuery);
	const searching = $derived(searchesLinks && !fetchError && found?.query !== trimmedQuery);
	/** The last answer stays in view, dimmed, until the next one is there. */
	const stale = $derived(searching && (found?.items.length ?? 0) > 0);
	const gate = new SkeletonGate(() => open && searching && !stale);

	function go(path: string): void {
		closePalette();
		void goto(path);
	}

	/** Leaves for a result or the search page; the words that led there are worth offering again. */
	function follow(path: string): void {
		addRecentSearch(userId, trimmedQuery);
		go(path);
	}

	const searchPath = (text: string) => `/search?q=${encodeURIComponent(text)}`;

	async function switchTheme(choice: ThemeChoice): Promise<void> {
		// The new theme opens from the row that asked for it; the palette is gone by then.
		const origin = originOf(activeRow());
		closePalette();
		themeState?.apply(choice, origin);
		const body = new FormData();
		body.set('theme', choice);
		body.set('returnTo', `${page.url.pathname}${page.url.search}`);
		try {
			// `x-sveltekit-action` makes the action return its result instead of a 303 redirect, so a
			// failed save (expired session, invalid value) is detectable rather than silently ignored.
			const response = await fetch('/settings?/setTheme', {
				method: 'POST',
				headers: { Accept: 'application/json', 'x-sveltekit-action': 'true' },
				body
			});
			const result = deserialize(await response.text());
			if (result.type !== 'success') {
				toasts.push(t('theme.saveFailed'), { tone: 'error' });
			}
		} catch {
			toasts.push(t('theme.saveFailed'), { tone: 'error' });
		}
	}

	const sectionEntries = $derived(
		sections.map((section): PaletteEntry => ({
			id: `section-${section.id}`,
			title: section.name,
			keywords: section.slug,
			subject: { kind: 'section', section, count: sectionCounts[section.id] ?? 0 },
			run: () => go(`/sections/${section.slug}`)
		}))
	);

	const actionEntries = $derived(
		paletteActions({
			isAdmin,
			theme: themeState?.value ?? 'system',
			go,
			compose: () => {
				closePalette();
				onCompose();
			},
			openHelp: () => {
				closePalette();
				onOpenHelp();
			},
			switchTheme: (choice) => void switchTheme(choice)
		})
	);

	const recentEntries = $derived(
		recent.map((text): PaletteEntry => ({
			id: `recent-${text}`,
			title: text,
			subtitle: t('palette.recentSub'),
			subject: { kind: 'command', icon: History },
			run: () => {
				query = text;
				chosenId = null;
				inputEl?.focus();
			}
		}))
	);

	const siteEntries = $derived(
		sites.map((site): PaletteEntry => ({
			id: `site-${site.domain}`,
			title: site.domain,
			subtitle: t('palette.siteSub'),
			subject: { kind: 'site', site },
			run: () => go(searchPath(site.domain))
		}))
	);

	const linkEntries = $derived(
		(searchesLinks ? (found?.items ?? []) : []).map((item): PaletteEntry => {
			// The feed's künye order: site · type · sections · author · likes (izgah-ui-v4 §4).
			const facts = [
				item.resource.domain,
				kunyeCase(contentTypeLabel(item.resource.contentType)),
				...item.sections.map((section) => section.name),
				item.author.name,
				item.resource.likeCount > 0 ? t('common.likes', { count: item.resource.likeCount }) : ''
			];
			return {
				id: `link-${item.resource.id}`,
				title: linkTitle(item.resource),
				subtitle: facts.filter(Boolean).join(' · '),
				subject: { kind: 'link', item },
				run: () => follow(`/resources/${item.resource.id}`)
			};
		})
	);

	const names = (entry: PaletteEntry) => ({
		name: entry.title,
		also: `${entry.subtitle ?? ''} ${entry.keywords ?? ''}`
	});
	const rankedSections = $derived(rankEntries(sectionEntries, trimmedQuery, names));
	const rankedActions = $derived(rankEntries(actionEntries, trimmedQuery, names));

	const groups = $derived.by((): PaletteGroup[] => {
		const links: PaletteGroup = {
			id: 'links',
			label: t('palette.group.links'),
			entries: gate.visible ? [] : linkEntries
		};
		const sectionGroup: PaletteGroup = {
			id: 'sections',
			label: t('palette.group.sections'),
			entries: scope === 'all' || scope === 'sections' ? rankedSections.map((r) => r.entry) : []
		};
		const actionGroup: PaletteGroup = {
			id: 'actions',
			label: t('palette.group.actions'),
			entries: scope === 'all' || scope === 'actions' ? rankedActions.map((r) => r.entry) : []
		};

		if (!trimmedQuery) {
			if (scope === 'all') {
				sectionGroup.entries = sectionGroup.entries.slice(0, SECTIONS_SHOWN);
			}
			const start: PaletteGroup[] =
				scope === 'all'
					? [
							{ id: 'recent', label: t('palette.group.recent'), entries: recentEntries },
							sectionGroup,
							{ id: 'sites', label: t('palette.group.sites'), entries: siteEntries },
							actionGroup
						]
					: [sectionGroup, actionGroup];
			return start.filter((group) => group.entries.length > 0);
		}

		// What the query names outright comes first, so links that arrive later do not push it away.
		const strong = (ranked: { rank: number }[]) => (ranked[0]?.rank ?? 0) >= STRONG_RANK;
		const above = [
			...(strong(rankedSections) ? [sectionGroup] : []),
			...(strong(rankedActions) ? [actionGroup] : [])
		];
		const below = [sectionGroup, actionGroup].filter((group) => !above.includes(group));
		const all: PaletteGroup = {
			id: 'search',
			entries:
				searchesLinks && !searching && (linkEntries.length > 0 || fetchError)
					? [
							{
								id: 'search-all',
								title:
									found && found.total > found.items.length && !fetchError
										? t('palette.seeAll', { query: trimmedQuery, count: found.total })
										: t('palette.fullSearch', { query: trimmedQuery }),
								subject: { kind: 'command', icon: Search },
								run: () => follow(searchPath(trimmedQuery))
							}
						]
					: []
		};
		return [...above, links, ...below, all].filter((group) => group.entries.length > 0);
	});

	/** What the arrow keys and Enter reach: everything in view but the dimmed links. */
	const flatItems = $derived(
		groups.filter((group) => !(stale && group.id === 'links')).flatMap((group) => group.entries)
	);
	const selectedIndex = $derived(
		Math.max(
			0,
			flatItems.findIndex((entry) => entry.id === chosenId)
		)
	);
	const selected = $derived(flatItems[selectedIndex]);
	const optionId = (entry: PaletteEntry) => `cmdk-opt-${entry.id.replace(/\s+/g, '_')}`;
	const activeOptionId = $derived(selected ? optionId(selected) : undefined);

	const statusAnnouncement = $derived.by(() => {
		if (!open) {
			return '';
		}
		if (searching) {
			return t('palette.status.searching');
		}
		if (fetchError) {
			return t('palette.status.error');
		}
		if (flatItems.length === 0) {
			return t('palette.status.empty');
		}
		return t('palette.status.count', { count: flatItems.length });
	});

	function activeRow(): HTMLElement | null {
		return activeOptionId
			? (dialogEl?.querySelector<HTMLElement>(`#${CSS.escape(activeOptionId)}`) ?? null)
			: null;
	}

	function closePalette(): void {
		if (dialogEl?.open) {
			dialogEl.close();
		} else {
			open = false;
		}
	}

	function handleDialogClose(): void {
		if (dialogEl) {
			dialogEl.returnValue = '';
		}
		open = false;
		query = '';
		scope = 'all';
		chosenId = null;
		found = null;
		failedQuery = null;
	}

	function clearQuery(): void {
		query = '';
		setScope('all');
	}

	function setScope(nextScope: ScopeId): void {
		scope = nextScope;
		chosenId = null;
		void tick().then(() => inputEl?.focus());
	}

	function forgetRecent(): void {
		clearRecentSearches(userId);
		recent = [];
		chosenId = null;
		inputEl?.focus();
	}

	function handleKeydown(event: KeyboardEvent): void {
		if (event.isComposing || event.keyCode === 229) {
			return;
		}
		if (event.key === 'Escape') {
			event.preventDefault();
			closePalette();
			return;
		}
		if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
			if (flatItems.length === 0) {
				return;
			}
			event.preventDefault();
			const step = event.key === 'ArrowDown' ? 1 : -1;
			chosenId = flatItems[(selectedIndex + step + flatItems.length) % flatItems.length]!.id;
			void tick().then(() => activeRow()?.scrollIntoView({ block: 'nearest' }));
			return;
		}
		// Only intercept Enter while the search field has the focus.
		if (event.key === 'Enter' && event.target === inputEl) {
			if (selected) {
				event.preventDefault();
				selected.run();
			} else if (trimmedQuery.length >= 1) {
				event.preventDefault();
				follow(searchPath(trimmedQuery));
			}
		}
	}

	// Sync modal <dialog> state with `open` prop.
	$effect(() => {
		const el = dialogEl;
		if (!el) {
			return;
		}
		if (open && !el.open) {
			el.showModal();
			void tick().then(() => {
				inputEl?.focus();
			});
		} else if (!open && el.open) {
			el.close();
		}
	});

	// What the empty palette offers is read again every time it opens.
	$effect(() => {
		if (!open) {
			return;
		}
		recent = readRecentSearches(userId);
		const controller = new AbortController();
		void fetch('/api/internal/search/sites', {
			headers: { Accept: 'application/json' },
			signal: controller.signal
		})
			.then((response) => (response.ok ? response.json() : null))
			.then((body: { sites?: PopularSite[] } | null) => {
				if (Array.isArray(body?.sites)) {
					sites = body.sites;
				}
			})
			// The group is an extra: without an answer it just is not there.
			.catch(() => {});
		return () => controller.abort();
	});

	// The highlight glides to the row the member moves to. When the list itself changes it is there
	// at once, so typing never sets anything in motion.
	let lastItems: PaletteEntry[] | null = null;
	$effect(() => {
		const el = highlightEl;
		const items = flatItems;
		const row = open ? activeRow() : null;
		if (!el) {
			return;
		}
		el.hidden = !row;
		if (row) {
			el.classList.toggle('is-instant', items !== lastItems);
			el.style.translate = `0 ${row.offsetTop}px`;
		}
		lastItems = row ? items : null;
	});

	// Quick search over the links, a moment after the last keystroke.
	$effect(() => {
		if (!open || !searchesLinks) {
			return;
		}
		const text = trimmedQuery;
		const controller = new AbortController();
		const timer = window.setTimeout(async () => {
			try {
				const response = await fetch(`/api/internal/search/quick?q=${encodeURIComponent(text)}`, {
					headers: { Accept: 'application/json' },
					signal: controller.signal
				});
				if (!response.ok) {
					throw new Error(`quick search answered ${response.status}`);
				}
				const body = (await response.json()) as { items?: SearchShareItem[]; totalCount?: number };
				const items = Array.isArray(body.items) ? body.items : [];
				if (!controller.signal.aborted) {
					found = { query: text, items, total: body.totalCount ?? items.length };
					failedQuery = null;
				}
			} catch {
				if (!controller.signal.aborted) {
					found = null;
					failedQuery = text;
				}
			}
		}, DEBOUNCE_MS);
		return () => {
			window.clearTimeout(timer);
			controller.abort();
		};
	});

	// Light-dismiss fallback for browsers without native `closedby="any"` (Safari).
	$effect(() => {
		const el = dialogEl;
		if (!el || 'closedBy' in HTMLDialogElement.prototype) {
			return;
		}

		let pressedOutside = false;

		const isOutside = (event: PointerEvent): boolean => {
			const rect = el.getBoundingClientRect();
			return (
				event.clientX < rect.left ||
				event.clientX > rect.right ||
				event.clientY < rect.top ||
				event.clientY > rect.bottom
			);
		};

		const onPointerDown = (event: PointerEvent) => {
			pressedOutside = event.target === el && isOutside(event);
		};

		const onPointerUp = (event: PointerEvent) => {
			if (pressedOutside && event.target === el && isOutside(event)) {
				closePalette();
			}
			pressedOutside = false;
		};

		el.addEventListener('pointerdown', onPointerDown);
		el.addEventListener('pointerup', onPointerUp);

		return () => {
			el.removeEventListener('pointerdown', onPointerDown);
			el.removeEventListener('pointerup', onPointerUp);
		};
	});
</script>

{#snippet lead(entry: PaletteEntry)}
	{#if entry.subject.kind === 'link'}
		{@const { resource } = entry.subject.item}
		<SiteIcon domain={resource.domain} assetKey={resource.siteIconAssetKey} size={20} />
	{:else if entry.subject.kind === 'section'}
		<SectionMark section={entry.subject.section} size={24} />
	{:else if entry.subject.kind === 'site'}
		<SiteIcon domain={entry.subject.site.domain} assetKey={entry.subject.site.iconKey} size={20} />
	{:else}
		{@const Icon = entry.subject.icon}
		<Icon class="size-4" aria-hidden="true" />
	{/if}
{/snippet}

{#snippet tail(entry: PaletteEntry)}
	{#if entry.subject.kind === 'link'}
		{@const { author, resource } = entry.subject.item}
		{#if resource.isCuratorPick}
			<Award class="cmdk-pick size-3.5" aria-hidden="true" />
			<span class="sr-only">{t('picks.badge')}</span>
		{/if}
		<MemberAvatar
			id={author.id}
			name={author.name}
			avatarAssetKey={author.avatarAssetKey}
			class="size-5 text-[9px]"
		/>
	{:else if entry.subject.kind === 'section' || entry.subject.kind === 'site'}
		{@const count = entry.subject.kind === 'site' ? entry.subject.site.count : entry.subject.count}
		<span class="cmdk-item-count" aria-hidden="true">{count}</span>
		<span class="sr-only">{t('nav.sectionCount', { count })}</span>
	{:else if entry.shortcut}
		<kbd class="kbd" aria-hidden="true">{entry.shortcut}</kbd>
	{/if}
{/snippet}

<dialog
	bind:this={dialogEl}
	id="command-palette-dialog"
	class="izgah-dialog cmdk-dialog"
	aria-label={t('palette.label')}
	closedby="any"
	onclose={handleDialogClose}
>
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div class="cmdk-shell glass" onkeydown={handleKeydown}>
		<div class="cmdk-input-row">
			<Search class="size-[18px] flex-none text-muted-foreground" aria-hidden="true" />
			<input
				bind:this={inputEl}
				class="field-bare cmdk-input"
				autocorrect="off"
				type="search"
				bind:value={query}
				oninput={() => (chosenId = null)}
				role="combobox"
				aria-label={t('palette.inputLabel')}
				aria-autocomplete="list"
				aria-expanded={flatItems.length > 0}
				aria-controls="cmdk-listbox"
				aria-activedescendant={activeOptionId}
				placeholder={t('palette.placeholder')}
				autocomplete="off"
				autocapitalize="none"
				spellcheck={false}
			/>
			{#if query.length > 0}
				<button
					type="button"
					class="cmdk-text-btn"
					onclick={clearQuery}
					aria-label={t('palette.clear')}
				>
					{t('palette.clearShort')}
				</button>
			{/if}
			<button
				type="button"
				class="cmdk-esc-btn"
				onclick={closePalette}
				aria-label={t('palette.close')}
			>
				<kbd class="kbd">Esc</kbd>
			</button>
		</div>

		<div class="cmdk-scopes" role="group" aria-label={t('palette.scopeLabel')}>
			{#each scopeTabs as tab (tab.id)}
				<button
					type="button"
					aria-pressed={scope === tab.id}
					aria-controls="cmdk-listbox"
					class="cmdk-scope"
					class:is-active={scope === tab.id}
					onclick={() => setScope(tab.id)}
				>
					{tab.label}
				</button>
			{/each}
		</div>

		<div class="visually-hidden" aria-live="polite" aria-atomic="true">
			{statusAnnouncement}
		</div>

		<div class="cmdk-main">
			<div class="cmdk-body">
				{#if gate.visible}
					<div class="cmdk-skeleton" aria-hidden="true">
						{#each ['76%', '58%', '66%'] as width (width)}
							<div class="cmdk-skeleton-row">
								<Skeleton class="size-6 shrink-0 rounded-md" />
								<div class="cmdk-skeleton-text" style:inline-size={width}>
									<Skeleton class="h-3" />
									<Skeleton class="h-2.5 w-2/3" />
								</div>
							</div>
						{/each}
					</div>
				{:else if fetchError}
					<div class="cmdk-error" role="status">
						<span>{t('palette.linkSearchFailed')}</span>
						<a href={searchPath(trimmedQuery)} class="cmdk-inline-link" onclick={closePalette}>
							{t('palette.openFullSearch')}
						</a>
					</div>
				{/if}

				<div id="cmdk-listbox" class="cmdk-list" role="listbox" aria-label={t('palette.results')}>
					<div bind:this={highlightEl} class="cmdk-highlight" role="presentation" hidden></div>
					{#each groups as group (group.id)}
						<div
							class="cmdk-group"
							class:is-tail={group.id === 'search'}
							class:is-stale={stale && group.id === 'links'}
							role="group"
							aria-labelledby={group.label ? `cmdk-group-${group.id}` : undefined}
							aria-label={group.label ? undefined : t('palette.openFullSearch')}
						>
							{#if group.label}
								<div id="cmdk-group-{group.id}" class="cmdk-group-label" role="presentation">
									{group.label}
								</div>
							{/if}
							{#each group.entries as entry (entry.id)}
								<button
									id={optionId(entry)}
									type="button"
									role="option"
									tabindex="-1"
									aria-selected={entry === selected}
									class="cmdk-item"
									class:is-selected={entry === selected}
									onpointermove={() => (chosenId = entry.id)}
									onclick={entry.run}
								>
									<span class="cmdk-item-lead">{@render lead(entry)}</span>
									<span class="cmdk-item-main">
										<span class="cmdk-item-title"><Highlight text={entry.title} {terms} /></span>
										{#if entry.subject.kind === 'link' && entry.subtitle}
											<span class="cmdk-item-sub"><Highlight text={entry.subtitle} {terms} /></span>
										{/if}
									</span>
									<span class="cmdk-item-tail">{@render tail(entry)}</span>
								</button>
							{/each}
						</div>
					{/each}
				</div>

				{#if !searching && !gate.visible && flatItems.length === 0}
					<div class="cmdk-empty">
						<p class="cmdk-empty-title">
							{#if trimmedQuery.length > 0 && !(scope === 'links' && trimmedQuery.length < MIN_QUERY)}
								{t('palette.noMatch', { query: trimmedQuery })}
							{:else if scope === 'links'}
								{t('palette.minChars')}
							{:else}
								{t('palette.nothing')}
							{/if}
						</p>
						<div class="cmdk-empty-actions">
							{#if trimmedQuery.length > 0 && scope !== 'all'}
								<button type="button" class="btn btn-subtle btn-sm" onclick={() => setScope('all')}>
									{t('palette.searchEverything')}
								</button>
							{:else if trimmedQuery.length > 0 || scope !== 'all'}
								<button type="button" class="btn btn-subtle btn-sm" onclick={clearQuery}>
									{t('palette.clear')}
								</button>
							{/if}
							{#if trimmedQuery.length > 0}
								<a
									href={searchPath(trimmedQuery)}
									class="btn btn-outline btn-sm"
									onclick={closePalette}
								>
									{t('palette.goFullSearch')}
								</a>
							{/if}
						</div>
					</div>
				{/if}
			</div>

			{#if selected}
				<div class="cmdk-preview"><PalettePreview entry={selected} /></div>
			{/if}
		</div>

		<div class="cmdk-foot">
			<div class="cmdk-hints" aria-hidden="true">
				<span class="cmdk-hint">
					<kbd class="kbd">↑</kbd><kbd class="kbd">↓</kbd>
					{t('palette.hint.navigate')}
				</span>
				<span class="cmdk-hint"><kbd class="kbd">↵</kbd> {t('palette.hint.open')}</span>
			</div>
			{#if trimmedQuery.length === 0 && recent.length > 0 && scope === 'all'}
				<button type="button" class="cmdk-text-btn" onclick={forgetRecent}>
					{t('palette.clearRecent')}
				</button>
			{:else}
				<span class="cmdk-count">{t('palette.resultCount', { count: flatItems.length })}</span>
			{/if}
		</div>
	</div>
</dialog>

<style>
	/* Do NOT set display unconditionally on <dialog>; scope layout inside [open] (modern-web-guidance). */
	dialog.cmdk-dialog {
		--row: 44px;
		max-inline-size: 37.5rem;
		inline-size: calc(100% - 2 * var(--gutter));
		max-block-size: min(76dvh, 36rem);
		margin-block-start: min(11vh, 6rem);
		margin-inline: auto;
		padding: 0;
		overflow: hidden;
		background: transparent;
	}

	dialog.cmdk-dialog[open] {
		display: flex;
		flex-direction: column;
	}

	/* Denser than the bars: this glass lies over a dimmed page and carries a list to read. */
	.cmdk-shell {
		--glass: color-mix(in oklab, var(--popover) 88%, transparent);
		--cmdk-ground: color-mix(in oklab, var(--foreground) 7%, transparent);
		display: flex;
		flex-direction: column;
		min-block-size: 0;
		max-block-size: inherit;
	}

	.cmdk-input-row {
		display: flex;
		flex: none;
		align-items: center;
		gap: 10px;
		padding: 13px var(--space-4) 11px;
	}

	.cmdk-input {
		flex: 1 1 auto;
		min-inline-size: 0;
		border: 0;
		background: transparent;
		font: var(--type-body);
		color: var(--foreground);
		outline: none;
		box-shadow: none;
	}

	.cmdk-input:focus-visible {
		outline: none;
		box-shadow: none;
	}

	.cmdk-input::placeholder {
		color: var(--muted-foreground);
	}

	.cmdk-input::-webkit-search-cancel-button {
		appearance: none;
	}

	.cmdk-text-btn,
	.cmdk-esc-btn {
		display: inline-flex;
		align-items: center;
		justify-content: center;
		flex: none;
		padding: 2px 6px;
		background: transparent;
		border: 0;
		border-radius: 6px;
		font: var(--type-hint);
		font-size: 0.75rem;
		color: var(--muted-foreground);
		cursor: pointer;
	}

	.cmdk-text-btn:hover {
		color: var(--foreground);
		background: var(--cmdk-ground);
	}

	.cmdk-esc-btn {
		padding: 2px;
	}

	.cmdk-scopes {
		display: flex;
		flex: none;
		align-items: center;
		gap: 4px;
		padding: 0 var(--space-3) 10px;
		border-block-end: 1px solid var(--hairline);
		overflow-x: auto;
	}

	.cmdk-scope {
		display: inline-flex;
		align-items: center;
		min-block-size: 26px;
		padding: 0 10px;
		border-radius: 9999px;
		font: var(--type-ui);
		font-size: 0.78125rem;
		color: var(--muted-foreground);
		background: transparent;
		border: 0;
		white-space: nowrap;
		cursor: pointer;
	}

	.cmdk-scope:hover:not(.is-active) {
		color: var(--foreground);
	}

	.cmdk-scope.is-active {
		font-weight: 600;
		color: var(--foreground);
		background: var(--cmdk-ground);
	}

	.cmdk-main {
		display: flex;
		flex: 1 1 auto;
		min-block-size: 0;
	}

	.cmdk-body {
		flex: 1 1 0;
		min-inline-size: 0;
		padding: var(--space-2);
		overflow-y: auto;
		overscroll-behavior: contain;
		scroll-padding-block: var(--space-2);
	}

	.cmdk-list {
		position: relative;
		isolation: isolate;
		display: grid;
		gap: var(--space-2);
	}

	/* Every row is as high as the highlight, so it only ever moves. */
	.cmdk-highlight {
		position: absolute;
		inset: 0 0 auto;
		z-index: -1;
		block-size: var(--row);
		background: var(--cmdk-ground);
		border-radius: 9px;
		pointer-events: none;
		transition: translate 140ms var(--ease);
	}

	.cmdk-highlight:global(.is-instant) {
		transition: none;
	}

	.cmdk-group {
		display: grid;
		min-inline-size: 0;
	}

	.cmdk-group.is-tail {
		padding-block-start: var(--space-2);
		border-block-start: 1px solid var(--hairline);
	}

	.cmdk-group.is-stale {
		opacity: 0.5;
	}

	.cmdk-group-label {
		padding: 6px 10px 4px;
		font: var(--type-ui);
		font-size: 0.71875rem;
		font-weight: 500;
		color: var(--muted-foreground);
	}

	.cmdk-item {
		display: flex;
		align-items: center;
		gap: 10px;
		inline-size: 100%;
		min-inline-size: 0;
		block-size: var(--row);
		padding: 0 10px;
		border: 0;
		border-radius: 9px;
		background: transparent;
		color: var(--foreground);
		text-align: start;
		cursor: pointer;
	}

	.cmdk-item-lead {
		display: grid;
		flex: none;
		place-items: center;
		inline-size: 24px;
		color: var(--muted-foreground);
	}

	.cmdk-item-main {
		flex: 1 1 auto;
		min-inline-size: 0;
		display: grid;
		gap: 1px;
	}

	.cmdk-item-title {
		font: var(--type-ui);
		font-weight: 500;
		color: var(--foreground);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.cmdk-item-sub {
		font: var(--type-hint);
		font-size: 0.75rem;
		color: var(--muted-foreground);
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}

	.cmdk-item-tail {
		display: flex;
		flex: none;
		align-items: center;
		gap: 8px;
	}

	.cmdk-item-tail :global(.cmdk-pick) {
		color: var(--primary);
	}

	.cmdk-item-count {
		font-size: 0.75rem;
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
	}

	.cmdk-preview {
		display: none;
	}

	/* Room for the preview: the palette keeps one height, so it stays still while the rows change. */
	@media (min-width: 1024px) {
		dialog.cmdk-dialog {
			max-inline-size: 56rem;
		}

		.cmdk-shell {
			block-size: min(76dvh, 34rem);
		}

		.cmdk-preview {
			display: grid;
			flex: 0 0 20rem;
			min-block-size: 0;
		}
	}

	.cmdk-skeleton-row {
		display: flex;
		align-items: center;
		gap: 10px;
		block-size: var(--row);
		padding: 0 10px;
	}

	.cmdk-skeleton-text {
		display: grid;
		gap: 6px;
	}

	.cmdk-error {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		gap: var(--space-2);
		margin: 0 0 var(--space-2);
		padding: var(--space-2) var(--space-3);
		border-radius: 8px;
		background: color-mix(in oklab, var(--destructive) 10%, transparent);
		border: 1px solid color-mix(in oklab, var(--destructive) 40%, transparent);
		color: var(--destructive);
		font: var(--type-hint);
	}

	.cmdk-inline-link {
		margin-inline-start: auto;
		font-weight: 600;
		color: inherit;
	}

	.cmdk-empty {
		display: grid;
		justify-items: center;
		gap: var(--space-3);
		padding: var(--space-6) var(--space-4);
		text-align: center;
	}

	.cmdk-empty-title {
		font: var(--type-ui);
		color: var(--muted-foreground);
	}

	.cmdk-empty-actions {
		display: flex;
		align-items: center;
		flex-wrap: wrap;
		justify-content: center;
		gap: var(--space-2);
	}

	.cmdk-foot {
		display: flex;
		flex: none;
		align-items: center;
		justify-content: space-between;
		gap: var(--space-3);
		min-block-size: 40px;
		padding: 6px var(--space-4);
		border-block-start: 1px solid var(--hairline);
		font: var(--type-meta);
		color: var(--muted-foreground);
	}

	.cmdk-hints {
		display: flex;
		align-items: center;
		gap: var(--space-3);
	}

	.cmdk-hint {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}

	.cmdk-count {
		white-space: nowrap;
	}

	@media (pointer: coarse) {
		dialog.cmdk-dialog {
			--row: 48px;
		}

		.cmdk-scope {
			min-block-size: 36px;
		}

		.cmdk-hints {
			display: none;
		}

		.cmdk-foot {
			justify-content: end;
		}
	}

	@media (forced-colors: active) {
		.cmdk-scope.is-active,
		.cmdk-item.is-selected {
			forced-color-adjust: none;
			background: Highlight;
			color: HighlightText;
		}

		.cmdk-item.is-selected
			:is(.cmdk-item-title, .cmdk-item-sub, .cmdk-item-lead, .cmdk-item-count) {
			color: HighlightText;
		}
	}
</style>
