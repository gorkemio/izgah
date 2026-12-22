<!--
  The palette's preview column (izgah-ui-v6.md §7): what the selected row leads to, drawn as the link
  or the section looks everywhere else. It repeats the row for the eye only, so it is hidden from
  assistive technology and holds nothing to click.
-->
<script lang="ts">
	import Heart from '@lucide/svelte/icons/heart';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import LinkCover from '#lib/components/media/LinkCover.svelte';
	import SiteIcon from '#lib/components/media/SiteIcon.svelte';
	import MemberAvatar from '#lib/components/member/MemberAvatar.svelte';
	import SectionMark from '#lib/components/sections/SectionMark.svelte';
	import { motifOf } from '#lib/feed/cini.ts';
	import { linkTint } from '#lib/feed/tint.ts';
	import { sectionTone } from '#lib/format/avatar.ts';
	import { formatShortDate } from '#lib/format/date.ts';
	import { resourceFacts } from '#lib/format/kunye.ts';
	import { linkTitle } from '#lib/format/title.ts';
	import { t } from '#lib/i18n/index.ts';
	import type { PaletteEntry } from './palette-entries.ts';

	let { entry }: { entry: PaletteEntry } = $props();
</script>

<aside class="preview" aria-hidden="true">
	{#if entry.subject.kind === 'link'}
		{@const { resource, author, sections, createdAt } = entry.subject.item}
		{#key resource.id}
			<div class="preview-picture tint-surface" style:--tint={linkTint(resource)}>
				<LinkCover {resource} ratio="16 / 9" sizes="300px" />
			</div>
		{/key}
		<p class="preview-facts">
			<SiteIcon domain={resource.domain} assetKey={resource.siteIconAssetKey} />
			<span class="truncate">{resourceFacts(resource).join(' · ')}</span>
		</p>
		<p class="preview-title">{linkTitle(resource)}</p>
		{#if resource.description && resource.description !== resource.title}
			<p class="preview-text">{resource.description}</p>
		{/if}
		{#if sections.length > 0}
			<p class="preview-sections">
				{#each sections as section (section.id)}
					<span class="preview-section"><SectionMark {section} size={16} />{section.name}</span>
				{/each}
			</p>
		{/if}
		<p class="preview-foot">
			<MemberAvatar
				id={author.id}
				name={author.name}
				avatarAssetKey={author.avatarAssetKey}
				class="size-5 text-[9px]"
			/>
			<span class="truncate">{author.name}</span>
			<span>{formatShortDate(createdAt)}</span>
			<span class="preview-counts">
				{#if resource.commentCount > 0}
					<span><MessageCircle class="size-3.5" />{resource.commentCount}</span>
				{/if}
				{#if resource.likeCount > 0}
					<span><Heart class="size-3.5" />{resource.likeCount}</span>
				{/if}
			</span>
		</p>
	{:else if entry.subject.kind === 'section'}
		{@const { section, count } = entry.subject}
		<div
			class="preview-picture preview-wall cini"
			data-motif={motifOf(section.slug)}
			style:--tint="var(--avatar-{sectionTone(section)})"
		>
			<span class="preview-plate"><SectionMark {section} size={32} /></span>
		</div>
		<p class="preview-title">{section.name}</p>
		<p class="preview-count">{t('nav.sectionCount', { count })}</p>
		{#if section.description}
			<p class="preview-text">{section.description}</p>
		{/if}
	{:else if entry.subject.kind === 'site'}
		{@const { site } = entry.subject}
		<div class="preview-picture preview-wall cini" data-motif={motifOf(site.domain)}>
			<span class="preview-plate">
				<SiteIcon domain={site.domain} assetKey={site.iconKey} size={32} />
			</span>
		</div>
		<p class="preview-title">{site.domain}</p>
		<p class="preview-count">{t('nav.sectionCount', { count: site.count })}</p>
	{:else}
		{@const Icon = entry.subject.icon}
		<div class="preview-picture preview-command"><Icon class="size-8" strokeWidth={1.5} /></div>
		<p class="preview-title">{entry.title}</p>
		{#if entry.subtitle}
			<p class="preview-text">{entry.subtitle}</p>
		{/if}
	{/if}
</aside>

<style>
	.preview {
		display: grid;
		align-content: start;
		gap: 8px;
		min-inline-size: 0;
		padding: var(--space-3);
		overflow: hidden;
		border-inline-start: 1px solid var(--hairline);
	}

	.preview p {
		margin: 0;
	}

	.preview-picture {
		--cover-radius: 10px;
		--plate: 64px;
		position: relative;
		margin-block-end: 4px;
		overflow: hidden;
		border-radius: 10px;
	}

	.preview-wall,
	.preview-command {
		display: grid;
		place-items: center;
		aspect-ratio: 16 / 9;
	}

	.preview-command {
		color: var(--muted-foreground);
		background: var(--muted);
	}

	.preview-plate {
		display: grid;
		place-items: center;
		inline-size: 64px;
		block-size: 64px;
		background: var(--card);
		border-radius: 17px;
		box-shadow: var(--elevation-lg);
	}

	.preview-facts,
	.preview-foot {
		display: flex;
		align-items: center;
		gap: 7px;
		min-inline-size: 0;
		font: var(--type-hint);
		font-size: 0.75rem;
		color: var(--muted-foreground);
	}

	.preview-title {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		overflow: hidden;
		font-size: 0.9375rem;
		font-weight: 600;
		line-height: 1.35;
		letter-spacing: -0.01em;
		overflow-wrap: anywhere;
	}

	.preview-text {
		display: -webkit-box;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 4;
		line-clamp: 4;
		overflow: hidden;
		font-size: 0.8125rem;
		line-height: 1.5;
		color: var(--muted-foreground);
	}

	.preview-count {
		font-size: 0.8125rem;
		color: var(--muted-foreground);
	}

	.preview-sections {
		display: flex;
		flex-wrap: wrap;
		gap: 4px 12px;
	}

	.preview-section {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		font-size: 0.8125rem;
	}

	.preview-counts,
	.preview-counts span {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}

	.preview-counts {
		gap: 10px;
		margin-inline-start: auto;
		font-variant-numeric: tabular-nums;
	}
</style>
