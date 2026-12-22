<!--
  Links to go on with from a link's page (izgah-ui-v6.md §8): from its sections, then from its site.
  Small cards with their pictures; the cover and title flow into the next page as everywhere (§18.4).
-->
<script lang="ts">
	import LinkCover from '#lib/components/media/LinkCover.svelte';
	import SiteIcon from '#lib/components/media/SiteIcon.svelte';
	import { linkTint } from '#lib/feed/tint.ts';
	import { linkTitle } from '#lib/format/title.ts';
	import { tilt } from '#lib/motion/pointer.ts';
	import type { FeedResource } from '#lib/types/feed.ts';

	interface Props {
		id: string;
		heading: string;
		links: FeedResource[];
	}

	let { id, heading, links }: Props = $props();
</script>

<section class="related" aria-labelledby={id}>
	<h2 {id}>{heading}</h2>
	<ul role="list">
		{#each links as link (link.id)}
			<li
				class="related-card tint-surface"
				id="{id}-{link.id}"
				data-resource-id={link.id}
				style:--tint={linkTint(link)}
			>
				<div data-link-cover {@attach tilt()}>
					<LinkCover resource={link} ratio="1200 / 630" sizes="(min-width: 760px) 260px, 60vw" />
				</div>
				<div class="related-text">
					<a href="/resources/{link.id}" class="stretched" data-link-title>{linkTitle(link)}</a>
					<p>
						<SiteIcon domain={link.domain} assetKey={link.siteIconAssetKey} />
						<span>{link.siteName || link.domain}</span>
					</p>
				</div>
			</li>
		{/each}
	</ul>
</section>

<style>
	.related {
		display: grid;
		gap: 12px;
		min-inline-size: 0;
	}

	h2 {
		font-size: 15px;
		font-weight: 600;
		letter-spacing: -0.01em;
	}

	/* A row that scrolls sideways where four cards do not fit. */
	ul {
		display: grid;
		grid-template-columns: repeat(4, minmax(220px, 1fr));
		gap: 14px;
		margin-inline: calc(-1 * var(--gutter));
		padding: 2px var(--gutter) 6px;
		overflow-x: auto;
		overscroll-behavior-x: contain;
		scroll-padding-inline: var(--gutter);
		scroll-snap-type: x proximity;
		scrollbar-width: none;
	}

	.related-card {
		position: relative;
		display: grid;
		grid-template-rows: auto 1fr;
		min-inline-size: 0;
		padding: 6px;
		scroll-snap-align: start;
		background: var(--tint-ground);
		border: 1px solid var(--tint-line);
		border-radius: var(--radius-xl);
		box-shadow: var(--shadow-sm);
		transition:
			border-color var(--dur-base) var(--ease),
			box-shadow var(--dur-base) var(--ease);
		--cover-radius: calc(var(--radius-xl) - 6px);
		--plate: 48px;
	}

	.related-card:hover {
		border-color: color-mix(in oklab, var(--tint-mark) 45%, var(--hairline));
		box-shadow: var(--shadow-md);
	}

	.related-card > [data-link-cover] {
		perspective: 700px;
	}

	.related-text {
		display: grid;
		align-content: space-between;
		gap: 8px;
		padding: 10px 8px 6px;
	}

	.related-text a {
		display: -webkit-box;
		overflow: hidden;
		font-size: 14px;
		font-weight: 600;
		line-height: 1.35;
		letter-spacing: -0.01em;
		color: var(--foreground);
		text-decoration: none;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
	}

	.related-text p {
		display: flex;
		align-items: center;
		gap: 6px;
		min-inline-size: 0;
		font-size: 12px;
		color: var(--muted-foreground);
	}

	.related-text p span:last-child {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
	}
</style>
