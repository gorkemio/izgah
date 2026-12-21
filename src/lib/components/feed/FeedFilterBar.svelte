<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import type { ContentType } from '#lib/server/db/schema.ts';
	import { Segmented } from '#lib/components/ui/segmented/index.ts';

	/**
	 * Content-type filter (docs/designs/izgah-ui-v5.md §5.4, izgah-ui-v6.md §17.2): a segmented
	 * row of links. The links keep the `?type=` URLs, so filters stay shareable and work in search.
	 */
	interface Props {
		basePath: string;
		activeType: ContentType | null;
		preserveParams?: Record<string, string | null | undefined>;
	}

	let { basePath, activeType, preserveParams }: Props = $props();

	const FILTERS: ReadonlyArray<{ param: ContentType | null; label: string }> = [
		{ param: null, label: t('filter.all') },
		{ param: 'article', label: t('contentType.article') },
		{ param: 'video', label: t('contentType.video') },
		{ param: 'repo', label: t('contentType.repo') },
		{ param: 'social', label: t('contentType.social') },
		{ param: 'web', label: t('contentType.web') }
	];

	function buildFilterHref(value: ContentType | null): string {
		const params = new URLSearchParams();
		if (preserveParams) {
			for (const [key, paramValue] of Object.entries(preserveParams)) {
				const trimmed = paramValue?.trim();
				if (trimmed) {
					params.set(key, trimmed);
				}
			}
		}
		if (value) {
			params.set('type', value);
		}
		const encoded = params.toString();
		return encoded ? `${basePath}?${encoded}` : basePath;
	}

	const items = $derived(
		FILTERS.map((filter) => ({
			value: filter.param ?? 'all',
			label: filter.label,
			href: buildFilterHref(filter.param)
		}))
	);
</script>

<nav class="feed-filter mb-4 max-w-full overflow-x-auto" aria-label={t('filter.label')}>
	<Segmented {items} value={activeType ?? 'all'} />
</nav>

<style>
	/*
	 * A size container, so the six equal segments never widen the feed column; they tighten on
	 * phones (360 px and up fit) and scroll sideways below that.
	 */
	.feed-filter {
		container-type: inline-size;
		scrollbar-width: none;
		overscroll-behavior-inline: contain;
	}

	@container (width < 27rem) {
		.feed-filter :global(.segmented) {
			--seg-pad: 0.25rem;
		}
	}

	.feed-filter::-webkit-scrollbar {
		display: none;
	}
</style>
