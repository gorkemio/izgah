<script lang="ts">
	import { snapshot } from '$app/navigation';
	import { t } from '#lib/i18n/index.ts';
	import { pageTitle } from '#lib/instance.ts';
	import FeedView from '#lib/components/feed/FeedView.svelte';
	import type { FeedSnapshot } from '#lib/types/feed.ts';
	import MemberAvatar from '#lib/components/member/MemberAvatar.svelte';
	import SectionMark from '#lib/components/sections/SectionMark.svelte';
	import { sectionTone } from '#lib/format/avatar.ts';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();

	let view = $state<ReturnType<typeof FeedView>>();

	// Back/Forward keeps pages loaded with "Load more" (izgah-ui-v2 §8.6).
	snapshot<FeedSnapshot | null>({
		id: 'section-feed',
		capture: () => view?.captureSnapshot() ?? null,
		restore: (value) => {
			if (value) {
				void view?.restoreSnapshot(value);
			}
		}
	});
</script>

<svelte:head>
	<title>{pageTitle(data.section.name)}</title>
</svelte:head>

{#snippet head()}
	<header
		class="section-head tint-surface"
		data-section-id={data.section.id}
		style:--tint="var(--avatar-{sectionTone(data.section)})"
	>
		<span data-section-mark><SectionMark section={data.section} size={48} /></span>
		<div class="section-title">
			<h1 id="section-page-heading" tabindex="-1" data-section-name>{data.section.name}</h1>
			{#if data.section.description}<p>{data.section.description}</p>{/if}
		</div>
		<div class="section-facts">
			<span>{t('sections.count', { count: data.shareCount })}</span>
			{#if data.contributors.length > 0}
				<span class="flex -space-x-1.5">
					{#each data.contributors as person (person.id)}
						<MemberAvatar
							id={person.id}
							name={person.name}
							avatarAssetKey={person.avatarAssetKey}
							class="size-7 text-[11px] ring-2 ring-card"
						/>
					{/each}
					<span class="sr-only">{data.contributors.map(({ name }) => name).join(', ')}</span>
				</span>
			{/if}
		</div>
	</header>
{/snippet}

<!-- Single reading column only: no right context rail on /sections/[slug] (izgah-ui-v3 §4 & §9). -->
<div class="section-feed-page">
	<nav aria-label={t('section.location')} class="section-breadcrumb">
		<a href="/sections" class="back-link">
			<span>{t('nav.allSections')}</span>
		</a>
	</nav>

	{#key data.section.id}
		<FeedView
			bind:this={view}
			{data}
			basePath="/sections/{data.section.slug}"
			headingId="section-page-heading"
			heading={data.section.name}
			description={data.section.description}
			emptyFiltered={t('section.emptyFiltered')}
			emptyFilteredReset={t('section.emptyFilteredReset')}
			emptyAll={t('section.emptyAll')}
			paginationLabel={t('section.pagination')}
			presetSectionIds={[data.section.id]}
			sectionId={data.section.id}
			{head}
		/>
	{/key}
</div>

<style>
	.section-feed-page {
		display: grid;
		gap: var(--space-3);
		min-inline-size: 0;
	}

	/* The card of the section list, opened: same mark, same name, same ground. */
	.section-head {
		display: flex;
		flex-wrap: wrap;
		align-items: center;
		gap: 12px 16px;
		padding: 18px 20px;
		background: var(--tint-ground);
		border: 1px solid var(--tint-line);
		border-radius: var(--radius-2xl);
		box-shadow: var(--shadow-sm);
	}

	.section-title {
		flex: 1 1 220px;
		min-inline-size: 0;
	}

	h1 {
		inline-size: fit-content;
		font-size: 26px;
		font-weight: 600;
		line-height: 1.15;
		letter-spacing: -0.03em;
		outline: none;
	}

	.section-title p {
		margin-block-start: 4px;
		font-size: 14px;
		line-height: 1.5;
		color: var(--muted-foreground);
		text-wrap: pretty;
	}

	.section-facts {
		display: flex;
		align-items: center;
		gap: 14px;
		font-size: 13px;
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
	}

	/* In line with the feed column below. */
	.section-breadcrumb {
		display: flex;
		align-items: center;
		inline-size: 100%;
		max-inline-size: var(--feed-w);
		margin-inline: auto;
	}

	.back-link {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font: var(--type-ui);
		color: var(--muted-foreground);
		text-decoration: none;
	}

	.back-link:hover {
		color: var(--foreground);
		text-decoration: none;
	}
</style>
