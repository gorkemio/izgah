<!--
  The search page before a search (izgah-ui-v6.md §8): the member's last searches, the sections, the
  sites the team links to most, and what the search understands, with examples that run.
-->
<script lang="ts">
	import History from '@lucide/svelte/icons/history';
	import { onMount } from 'svelte';
	import { clearRecentSearches, readRecentSearches } from '#lib/client/recent-searches.ts';
	import SiteIcon from '#lib/components/media/SiteIcon.svelte';
	import SectionMark from '#lib/components/sections/SectionMark.svelte';
	import { Kbd } from '#lib/components/ui/kbd/index.ts';
	import { t } from '#lib/i18n/index.ts';

	interface Props {
		userId: string;
		sections: Array<{
			id: string;
			slug: string;
			name: string;
			tone: number | null;
			icon: string | null;
		}>;
		/** Links per section. */
		counts: Record<string, number>;
		sites: Array<{ domain: string; iconKey: string | null; count: number }>;
	}

	let { userId, sections, counts, sites }: Props = $props();

	// Kept in this browser only, so the list arrives with the page's script.
	let recent = $state.raw<string[]>([]);
	onMount(() => {
		recent = readRecentSearches(userId);
	});

	const searchHref = (query: string) => `/search?${new URLSearchParams({ q: query })}`;

	const tips = $derived([
		{ label: t('search.tipNotes'), example: t('search.tipNotesExample') },
		{ label: t('search.tipForms'), example: t('search.tipFormsExample').split(',')[0] },
		{ label: t('search.tipUrl'), example: 'sveltejs/kit' },
		{ label: t('search.tipQuotes'), example: '"local first" -react' }
	]);
</script>

<div class="search-start">
	{#if recent.length > 0}
		<section aria-labelledby="search-recent">
			<div class="group-head">
				<h2 id="search-recent">{t('palette.group.recent')}</h2>
				<button
					type="button"
					class="clear"
					onclick={() => {
						clearRecentSearches(userId);
						recent = [];
					}}
				>
					{t('palette.clearRecent')}
				</button>
			</div>
			<ul class="chips" role="list">
				{#each recent as query (query)}
					<li>
						<a class="chip" href={searchHref(query)}>
							<History class="size-4 text-muted-foreground" aria-hidden="true" />
							<span>{query}</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if sections.length > 0}
		<section aria-labelledby="search-sections">
			<h2 id="search-sections">{t('nav.sections')}</h2>
			<ul class="tiles" role="list">
				{#each sections as section (section.id)}
					<li>
						<a class="tile" href="/sections/{section.slug}">
							<SectionMark {section} size={32} />
							<span class="tile-name">{section.name}</span>
							{#if counts[section.id]}
								<span class="count" aria-hidden="true">{counts[section.id]}</span>
							{/if}
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if sites.length > 0}
		<section aria-labelledby="search-sites">
			<h2 id="search-sites">{t('palette.group.sites')}</h2>
			<ul class="chips" role="list">
				{#each sites as site (site.domain)}
					<li>
						<a class="chip" href={searchHref(site.domain)}>
							<SiteIcon domain={site.domain} assetKey={site.iconKey} size={20} />
							<span>{site.domain}</span>
							<span class="count" aria-hidden="true">{site.count}</span>
						</a>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<section aria-labelledby="search-tips">
		<h2 id="search-tips">{t('search.tips')}</h2>
		<ul class="tips" role="list">
			{#each tips as tip (tip.label)}
				<li>
					<span>{tip.label}</span>
					<a href={searchHref(tip.example)}><code>{tip.example}</code></a>
				</li>
			{/each}
		</ul>
		<p class="slash">
			<Kbd>/</Kbd>
			{t('search.slashHint')}
		</p>
	</section>
</div>

<style>
	.search-start {
		container: search-start / inline-size;
		display: grid;
		gap: 28px;
	}

	section {
		display: grid;
		gap: 12px;
		min-inline-size: 0;
	}

	h2 {
		font-size: 15px;
		font-weight: 600;
		letter-spacing: -0.01em;
	}

	.group-head {
		display: flex;
		align-items: baseline;
		justify-content: space-between;
		gap: 12px;
	}

	.clear {
		font-size: 12.5px;
		color: var(--muted-foreground);
		cursor: pointer;
	}

	.clear:hover {
		color: var(--foreground);
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.chips {
		display: flex;
		flex-wrap: wrap;
		gap: 8px;
	}

	.chip,
	.tile {
		display: flex;
		align-items: center;
		gap: 8px;
		color: var(--foreground);
		text-decoration: none;
		background: var(--card);
		border: 1px solid var(--hairline);
		transition:
			background-color var(--dur-fast) var(--ease),
			border-color var(--dur-fast) var(--ease);
	}

	.chip {
		min-block-size: 36px;
		padding: 0 14px 0 10px;
		font-size: 13.5px;
		border-radius: 999px;
	}

	.chip:hover,
	.tile:hover {
		background: var(--accent);
		border-color: var(--border);
	}

	.tiles {
		display: grid;
		grid-template-columns: repeat(2, minmax(0, 1fr));
		gap: 10px;
	}

	.tile {
		gap: 12px;
		padding: 12px;
		font-size: 14px;
		font-weight: 600;
		border-radius: var(--radius-xl);
		box-shadow: var(--shadow-xs);
	}

	.tile-name {
		flex: 1;
		min-inline-size: 0;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.count {
		font-size: 12px;
		font-weight: 400;
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
	}

	.tips {
		display: grid;
		gap: 8px;
		font-size: 13.5px;
		color: var(--muted-foreground);
	}

	.tips li {
		display: flex;
		flex-wrap: wrap;
		align-items: baseline;
		gap: 4px 8px;
	}

	.tips a {
		color: var(--foreground);
		text-decoration: none;
	}

	code {
		padding: 2px 7px;
		font-family: var(--font-mono);
		font-size: 12px;
		background: var(--muted);
		border-radius: var(--radius-sm);
	}

	.tips a:hover code {
		text-decoration: underline;
		text-underline-offset: 3px;
	}

	.slash {
		display: flex;
		align-items: center;
		gap: 6px;
		font-size: 12.5px;
		color: var(--muted-foreground);
	}

	@media (pointer: coarse) {
		.chip {
			min-block-size: 44px;
		}

		.slash {
			display: none;
		}
	}

	@container search-start (width >= 620px) {
		.tiles {
			grid-template-columns: repeat(3, minmax(0, 1fr));
		}
	}
</style>
