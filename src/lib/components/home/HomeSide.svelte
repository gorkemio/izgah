<!--
  The modules beside the feed (izgah-ui-v6.md §18.2): today, popular, people and the sections' week. The
  feed decides whether they stand in a column or scroll sideways in one row.
-->
<script lang="ts">
	import MemberAvatar from '#lib/components/member/MemberAvatar.svelte';
	import SectionMark from '#lib/components/sections/SectionMark.svelte';
	import { sectionTone } from '#lib/format/avatar.ts';
	import { t } from '#lib/i18n/index.ts';
	import AnimatedNumber from '#lib/motion/AnimatedNumber.svelte';
	import { glide } from '#lib/motion/pointer.ts';
	import type { FeedSummary } from '#lib/types/summary.ts';
	import PopularLinks from './PopularLinks.svelte';

	let { summary }: { summary: FeedSummary } = $props();

	const busiest = $derived(Math.max(1, ...summary.sections.map((section) => section.shareCount)));
	const firstName = (name: string) => name.split(' ')[0];
</script>

<div class="side-card today">
	<h2>{t('home.today')}</h2>
	<div class="today-numbers">
		<p>
			<AnimatedNumber value={summary.todayShares} class="today-number" />
			<span>{t('home.linksUnit', { count: summary.todayShares })}</span>
		</p>
		<p>
			<AnimatedNumber value={summary.todayComments} class="today-number" />
			<span>{t('home.commentsUnit', { count: summary.todayComments })}</span>
		</p>
	</div>
	{#if summary.todaySharers.length > 0}
		<ul class="faces" role="list" aria-label={t('home.sharedToday')}>
			{#each summary.todaySharers as member (member.id)}
				<li title={member.name}>
					<MemberAvatar
						id={member.id}
						name={member.name}
						avatarAssetKey={member.avatarAssetKey}
						class="size-8 text-[12px]"
					/>
					<span class="sr-only">{member.name}</span>
				</li>
			{/each}
		</ul>
	{:else}
		<p class="today-quiet">{t('home.quietToday')}</p>
	{/if}
</div>

{#if summary.popular.length > 0}
	<PopularLinks links={summary.popular} />
{/if}

{#if summary.activeMembers.length > 0}
	<div class="side-card">
		<h2>{t('home.people')}</h2>
		<ul class="people" role="list">
			{#each summary.activeMembers as member (member.id)}
				<li>
					<MemberAvatar
						id={member.id}
						name={member.name}
						avatarAssetKey={member.avatarAssetKey}
						class="size-10 text-[14px]"
					/>
					<span class="people-name" title={member.name}>{firstName(member.name)}</span>
					<span class="people-count">{t('feed.dayCount', { count: member.shareCount })}</span>
				</li>
			{/each}
		</ul>
	</div>
{/if}

{#if summary.sections.length > 0}
	<div class="side-card">
		<h2>{t('home.sectionsWeek')}</h2>
		<div class="glide-list" {@attach glide('.section-row')}>
			<span class="glide-highlight" data-glide-highlight aria-hidden="true"></span>
			<ul role="list">
				{#each summary.sections as section (section.id)}
					<li class="section-row glide-row">
						<SectionMark {section} size={24} />
						<a href="/sections/{section.slug}" class="stretched">{section.name}</a>
						<span class="section-count">
							{section.shareCount}
							<span class="sr-only">{t('home.linksUnit', { count: section.shareCount })}</span>
						</span>
						<span
							class="section-bar"
							style:--share={section.shareCount / busiest}
							style:--tone="var(--avatar-{sectionTone(section)})"
							aria-hidden="true"
						></span>
					</li>
				{/each}
			</ul>
		</div>
	</div>
{/if}

<style>
	.today-numbers {
		display: flex;
		gap: 24px;
		padding: 2px 8px 0;
	}

	.today-numbers p {
		display: grid;
		font-size: 12.5px;
		color: var(--muted-foreground);
	}

	.today-numbers :global(.today-number) {
		font-size: 38px;
		font-weight: 600;
		line-height: 1.05;
		letter-spacing: -0.045em;
		color: var(--foreground);
	}

	.faces {
		display: flex;
		margin: 12px 8px 6px;
		padding: 0;
		list-style: none;
	}

	.faces li {
		border: 2px solid var(--card);
		border-radius: 50%;
	}

	.faces li + li {
		margin-inline-start: -8px;
	}

	.today-quiet {
		padding: 10px 8px 6px;
		font-size: 13px;
		color: var(--muted-foreground);
	}

	.people {
		display: grid;
		grid-template-columns: repeat(5, minmax(0, 1fr));
		margin: 0;
		padding: 4px 4px 6px;
		list-style: none;
	}

	.people li {
		display: grid;
		justify-items: center;
		text-align: center;
	}

	.people-name {
		max-inline-size: 100%;
		margin-block-start: 7px;
		overflow: hidden;
		font-size: 12.5px;
		font-weight: 500;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.people-count {
		font-size: 11.5px;
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
	}

	.section-row {
		position: relative;
		display: grid;
		grid-template-columns: auto minmax(0, 1fr) auto;
		align-items: center;
		gap: 5px 10px;
		padding: 7px 8px 8px;
		font-size: 13px;
	}

	.section-row a {
		overflow: hidden;
		font-weight: 500;
		color: var(--foreground);
		text-decoration: none;
		text-overflow: ellipsis;
		white-space: nowrap;
	}

	.section-count {
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
	}

	.section-bar {
		grid-column: 2 / -1;
		block-size: 4px;
		background: color-mix(in oklab, var(--foreground) 7%, transparent);
		border-radius: 2px;
		overflow: hidden;
	}

	.section-bar::before {
		content: '';
		display: block;
		block-size: 100%;
		background: var(--tone);
		border-radius: 2px;
		transform: scaleX(var(--share));
		transform-origin: 0 50%;
		transition: transform var(--dur-pane) var(--ease);
	}

	@container feed (width < 940px) {
		.section-row:nth-child(n + 5) {
			display: none;
		}
	}

	@media (forced-colors: active) {
		.section-bar::before {
			background: CanvasText;
		}
	}

	/* First load only. */
	@media (prefers-reduced-motion: no-preference) {
		:global(:root:not([data-entered], [data-effects='reduced'])) .section-bar::before {
			animation: bar-grow 520ms var(--ease-out) 160ms backwards;
		}
	}

	@keyframes bar-grow {
		from {
			transform: scaleX(0);
		}
	}
</style>
