<script lang="ts">
	import { snapshot } from '$app/navigation';
	import { t } from '#lib/i18n/index.ts';
	import { pageTitle } from '#lib/instance.ts';
	import FeedView from '#lib/components/feed/FeedView.svelte';
	import HomeBoard from '#lib/components/home/HomeBoard.svelte';
	import HomeSide from '#lib/components/home/HomeSide.svelte';
	import type { FeedSnapshot } from '#lib/types/feed.ts';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let view = $state<ReturnType<typeof FeedView>>();
	const shownLarge = $derived(new Set(data.board?.picks.items.map((pick) => pick.resource.id)));

	// Back/Forward keeps pages loaded with "Load more" (izgah-ui-v2 §8.6).
	snapshot<FeedSnapshot | null>({
		id: 'feed',
		capture: () => view?.captureSnapshot() ?? null,
		restore: (value) => {
			if (value) {
				void view?.restoreSnapshot(value);
			}
		}
	});
</script>

<svelte:head>
	<title>{pageTitle(t('page.feed'))}</title>
</svelte:head>

{#snippet board(dayTarget: (key: string) => string | null)}
	{#if data.board}
		<HomeBoard
			board={data.board}
			todayKey={data.todayKey}
			isAdmin={data.user.role === 'admin'}
			{dayTarget}
		/>
	{/if}
{/snippet}

{#snippet side()}
	{#if data.board}
		<HomeSide summary={data.board.summary} />
	{/if}
{/snippet}

<FeedView
	bind:this={view}
	{data}
	basePath="/"
	headingId="feed-page-heading"
	heading={t('page.feed')}
	description={t('feed.description')}
	emptyFiltered={t('feed.emptyFiltered')}
	emptyFilteredReset={t('feed.emptyFilteredReset')}
	emptyAll={t('feed.emptyAll')}
	paginationLabel={t('feed.pagination')}
	board={data.board ? board : undefined}
	{shownLarge}
	side={data.board ? side : undefined}
/>
