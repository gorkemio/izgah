<script lang="ts">
	import type { Snippet } from 'svelte';
	import Highlight from '#lib/components/ui/Highlight.svelte';
	import MediaFrame from '#lib/components/media/MediaFrame.svelte';
	import SiteIcon from '#lib/components/media/SiteIcon.svelte';
	import type { FeedShareItem } from '#lib/types/feed.ts';

	interface Props {
		item: FeedShareItem;
		titleId: string;
		/** First image-bearing post loads eagerly with high priority; the rest lazily. */
		priorityImage?: boolean;
		/** Search terms to mark in the title. */
		highlightTerms?: readonly string[];
		/** The künye line, set under the title and beside the thumbnail. */
		kunye?: Snippet;
	}

	const REPO_HOSTS = new Set(['github.com', 'gitlab.com', 'codeberg.org', 'bitbucket.org']);

	let { item, titleId, priorityImage = false, highlightTerms = [], kunye }: Props = $props();

	let imgFailed = $state(false);

	let lastAssetKey: string | null = null;
	$effect.pre(() => {
		if (item.resource.thumbnailAssetKey !== lastAssetKey) {
			lastAssetKey = item.resource.thumbnailAssetKey;
			imgFailed = false;
		}
	});

	function extractRepoSlug(rawUrl: string): string | null {
		try {
			const parsed = new URL(rawUrl);
			const host = parsed.hostname.replace(/^www\./, '').toLowerCase();
			if (!REPO_HOSTS.has(host)) {
				return null;
			}
			const segments = parsed.pathname.split('/').filter(Boolean);
			if (segments.length >= 2) {
				return `${segments[0]}/${segments[1]}`;
			}
		} catch {
			return null;
		}
		return null;
	}

	/** Without a page title the address itself is the title: host and path, no scheme or "www.". */
	function displayAddress(rawUrl: string): string {
		try {
			const parsed = new URL(rawUrl);
			const path = `${parsed.pathname}${parsed.search}`.replace(/\/$/, '');
			return `${parsed.hostname.replace(/^www\./, '')}${path}`;
		} catch {
			return rawUrl;
		}
	}

	const showThumbnail = $derived(Boolean(item.resource.thumbnailAssetKey && !imgFailed));
	const repoSlug = $derived(extractRepoSlug(item.resource.canonicalUrl || item.rawUrl));
	const title = $derived(
		item.resource.title ||
			(item.resource.contentType === 'repo' && repoSlug ? repoSlug : null) ||
			displayAddress(item.resource.canonicalUrl || item.rawUrl)
	);
</script>

<!-- Link card (docs/designs/izgah-ui-v5.md §5.1): the facts line with a site tile, the title, a
     two-line description and an optional 16:10 thumbnail on the right. -->
<div
	class="link-attachment mt-3 flex gap-3.5 rounded-lg border border-hairline bg-background p-3 transition-colors hover:bg-accent/40"
	class:has-thumbnail={showThumbnail}
>
	<div class="attachment-text grid min-w-0 flex-1 content-start gap-1">
		<div class="flex min-w-0 items-start gap-1.5">
			<SiteIcon
				domain={item.resource.domain}
				assetKey={item.resource.siteIconAssetKey ?? null}
				class="mt-px"
			/>
			<div class="min-w-0 flex-1">{@render kunye?.()}</div>
		</div>
		<h3
			id={titleId}
			class="attachment-title text-[14.5px] leading-snug font-medium tracking-[-0.01em] text-balance"
		>
			<a
				href={item.rawUrl}
				target="_blank"
				rel="noopener noreferrer"
				class="card-title-link content-link text-foreground no-underline decoration-1 underline-offset-2 visited:text-visited hover:underline"
			>
				<Highlight text={title} terms={highlightTerms} />
			</a>
		</h3>
		{#if item.resource.description}
			<p class="line-clamp-2 text-[13px] leading-snug text-muted-foreground">
				{item.resource.description}
			</p>
		{/if}
	</div>
	{#if showThumbnail && item.resource.thumbnailAssetKey}
		<MediaFrame
			class="card-thumbnail-frame w-24 shrink-0 self-start rounded-md sm:w-28"
			imgClass="card-thumbnail"
			ratio="16 / 10"
			src={`/media/thumbnails/${encodeURIComponent(item.resource.thumbnailAssetKey)}`}
			width={item.resource.thumbnailWidth ?? 1200}
			height={item.resource.thumbnailHeight ?? 630}
			loading={priorityImage ? 'eager' : 'lazy'}
			fetchpriority={priorityImage ? 'high' : 'auto'}
			onfail={() => {
				imgFailed = true;
			}}
		/>
	{/if}
</div>
