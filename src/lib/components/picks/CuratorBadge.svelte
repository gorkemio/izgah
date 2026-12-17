<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import Award from '@lucide/svelte/icons/award';

	/** "Curator pick" on a feed entry; opens the note on the resource page (izgah-curator-picks.md §2.4). */
	interface Props {
		resourceId: string;
		title: string;
	}

	let { resourceId, title }: Props = $props();
</script>

<a
	href="/resources/{resourceId}#curator-pick"
	class="curator-badge inline-flex shrink-0 items-center gap-1 rounded-full border border-hairline px-1.5 py-px text-[11px] font-medium text-foreground no-underline transition-colors hover:bg-accent"
	aria-label={t('picks.badgeLabel', { title })}
>
	<Award class="size-3 text-primary" aria-hidden="true" />
	<span class="max-sm:sr-only">{t('picks.badge')}</span>
</a>
