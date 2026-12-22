<script lang="ts">
	import { EmptyState } from '#lib/components/ui/empty/index.ts';
	import { t } from '#lib/i18n/index.ts';
	import { pageTitle } from '#lib/instance.ts';
	import { formatWhen } from '#lib/format/date.ts';
	import SectionMark from '#lib/components/sections/SectionMark.svelte';
	import SectionMosaic from '#lib/components/sections/SectionMosaic.svelte';
	import { sectionTone } from '#lib/format/avatar.ts';
	import MemberAvatar from '#lib/components/member/MemberAvatar.svelte';
	import { buttonVariants } from '#lib/components/ui/button/index.ts';
	import FolderOpen from '@lucide/svelte/icons/folder-open';
	import Settings2 from '@lucide/svelte/icons/settings-2';
	import type { PageData } from './$types';

	let { data }: { data: PageData } = $props();
</script>

{#snippet manageAction()}
	<a class={buttonVariants({ size: 'sm' })} href="/admin/sections">{t('sections.manage')}</a>
{/snippet}

<svelte:head>
	<title>{pageTitle(t('nav.sections'))}</title>
</svelte:head>

<!-- Sections (izgah-ui-v6.md §8): one card per section in its tone, with its newest pictures, its count,
     the latest share and the people who shared there. The whole card opens the section. -->
<section
	class="sections-index mx-auto grid w-full max-w-[1040px] gap-6"
	aria-labelledby="sections-heading"
>
	<header class="flex flex-wrap items-end justify-between gap-4">
		<div class="grid gap-1">
			<h1
				id="sections-heading"
				tabindex="-1"
				class="text-2xl font-semibold tracking-[-0.02em] outline-none"
			>
				{t('nav.sections')}
			</h1>
			<p class="text-[14px] text-muted-foreground">{t('sections.subtitle')}</p>
		</div>
		{#if data.user.role === 'admin' && data.sections.length > 0}
			<a class={buttonVariants({ variant: 'outline', size: 'sm' })} href="/admin/sections">
				<Settings2 aria-hidden="true" />
				<span>{t('sections.manage')}</span>
			</a>
		{/if}
	</header>

	{#if data.sections.length === 0}
		<EmptyState
			icon={FolderOpen}
			title={t('sections.emptyTitle')}
			description={data.user.role === 'admin'
				? t('sections.emptyAdmin')
				: t('sections.emptyMember')}
			action={data.user.role === 'admin' ? manageAction : undefined}
		/>
	{:else}
		<ul class="section-list" role="list">
			{#each data.sections as section, index (section.id)}
				<li
					class="section-row tint-surface"
					data-section-id={section.id}
					style:--tint="var(--avatar-{sectionTone(section)})"
				>
					{#if section.covers.length > 0}
						<!-- The same way in as the name below, for the pointer. -->
						<a
							href="/sections/{section.slug}"
							class="section-pictures"
							tabindex="-1"
							aria-hidden="true"
						>
							<SectionMosaic covers={section.covers} eager={index < 2} />
						</a>
					{/if}
					<div class="section-text">
						<div class="section-head">
							<span data-section-mark><SectionMark {section} size={32} /></span>
							<h2>
								<a class="section-link stretched" href="/sections/{section.slug}" data-section-name>
									{section.name}
								</a>
							</h2>
							<span class="section-count">
								{t('sections.count', { count: section.shareCount })}
							</span>
						</div>
						{#if section.description}
							<p class="section-desc">{section.description}</p>
						{/if}
						{#if section.contributors.length > 0}
							<div class="section-people">
								<div class="flex -space-x-1.5">
									{#each section.contributors as person (person.id)}
										<MemberAvatar
											id={person.id}
											name={person.name}
											avatarAssetKey={person.avatarAssetKey}
											class="size-6 text-[10px] ring-2 ring-card"
										/>
									{/each}
									<span class="sr-only">
										{section.contributors.map((person) => person.name).join(', ')}
									</span>
								</div>
								{#if section.lastSharedAt}
									<time datetime={section.lastSharedAt}>{formatWhen(section.lastSharedAt)}</time>
								{/if}
							</div>
						{/if}
					</div>
				</li>
			{/each}
		</ul>
	{/if}
</section>

<style>
	.sections-index {
		container: sections / inline-size;
	}

	.section-list {
		display: grid;
		grid-template-columns: minmax(0, 1fr);
		gap: 18px;
	}

	.section-row {
		position: relative;
		display: grid;
		grid-template-rows: auto 1fr;
		min-inline-size: 0;
		padding: 8px;
		background: var(--tint-ground);
		border: 1px solid var(--tint-line);
		border-radius: var(--radius-2xl);
		box-shadow: var(--shadow-sm);
		transition:
			border-color var(--dur-base) var(--ease),
			box-shadow var(--dur-base) var(--ease);
	}

	.section-row:hover {
		border-color: color-mix(in oklab, var(--tint-mark) 45%, var(--hairline));
		box-shadow: var(--shadow-md);
	}

	/* Above the stretched link, so the pictures feel the pointer. */
	.section-pictures {
		position: relative;
		z-index: 1;
		display: block;
	}

	.section-text {
		display: grid;
		grid-template-rows: auto 1fr;
		gap: 8px;
		padding: 14px 10px 8px;
	}

	.section-head {
		display: flex;
		align-items: center;
		gap: 10px;
		min-inline-size: 0;
	}

	h2 {
		flex: 1;
		min-inline-size: 0;
		font-size: 17px;
		font-weight: 600;
		letter-spacing: -0.016em;
	}

	.section-link {
		display: block;
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		color: var(--foreground);
		text-decoration: none;
	}

	.section-count,
	.section-people time {
		font-size: 12.5px;
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
	}

	.section-desc {
		font-size: 14px;
		line-height: 1.55;
		color: var(--muted-foreground);
		text-wrap: pretty;
	}

	.section-people {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
	}

	@container sections (width >= 680px) {
		.section-list {
			grid-template-columns: repeat(2, minmax(0, 1fr));
		}
	}
</style>
