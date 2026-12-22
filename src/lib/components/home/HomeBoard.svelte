<!-- The top of the home page: the deck of picks and the week's rhythm (izgah-ui-v6.md §18.2). -->
<script lang="ts">
	import Award from '@lucide/svelte/icons/award';
	import { EmptyState } from '#lib/components/ui/empty/index.ts';
	import { t } from '#lib/i18n/index.ts';
	import type { CuratorPickStrip } from '#lib/types/picks.ts';
	import type { FeedSummary } from '#lib/types/summary.ts';
	import PickDeck from './PickDeck.svelte';
	import WeekRhythm from './WeekRhythm.svelte';

	interface Props {
		board: { picks: CuratorPickStrip; summary: FeedSummary };
		todayKey: string;
		isAdmin: boolean;
		dayTarget: (key: string) => string | null;
	}

	let { board, todayKey, isAdmin, dayTarget }: Props = $props();

	const hasPicks = $derived(board.picks.items.length > 0);
	const hasDeck = $derived(hasPicks || board.summary.popular.length > 0);
	const hasWeek = $derived(board.summary.week.some((day) => day.count > 0));
</script>

<div class="board" class:has-both={hasDeck && hasWeek}>
	<PickDeck picks={board.picks} fallback={board.summary.popular[0] ?? null} />
	{#if hasWeek}
		<WeekRhythm week={board.summary.week} {todayKey} {dayTarget} />
	{/if}
</div>
{#if !hasPicks && isAdmin}
	<aside class="board-hint" aria-label={t('picks.title')}>
		<EmptyState size="sm" icon={Award} description={t('picks.emptyAdmin')} />
	</aside>
{/if}

<style>
	.board {
		display: grid;
		gap: 16px;
	}

	.board-hint {
		margin-block-start: 16px;
	}

	@container feed (width >= 640px) {
		.board.has-both {
			grid-template-columns: minmax(0, 1fr) 224px;
		}
	}

	/* First load only (§18.4): the two panels rise. */
	@media (prefers-reduced-motion: no-preference) {
		:global(:root:not([data-entered], [data-effects='reduced'])) .board > :global(*) {
			animation: izgah-rise 420ms var(--ease-out) backwards;
		}
	}
</style>
