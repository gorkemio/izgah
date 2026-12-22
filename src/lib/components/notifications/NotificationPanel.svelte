<!--
  What the bell opens: who did what, day by day, with the unread ones marked (izgah-ui-v6.md §17.2).
  Loaded the first time the bell is reached for.
-->
<script lang="ts">
	import BellOff from '@lucide/svelte/icons/bell-off';
	import CheckCheck from '@lucide/svelte/icons/check-check';
	import Heart from '@lucide/svelte/icons/heart';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import Repeat2 from '@lucide/svelte/icons/repeat-2';
	import { SkeletonGate } from '#lib/client/skeleton-gate.svelte.ts';
	import MemberAvatar from '#lib/components/member/MemberAvatar.svelte';
	import { EmptyState } from '#lib/components/ui/empty/index.ts';
	import { Segmented } from '#lib/components/ui/segmented/index.ts';
	import { Skeleton } from '#lib/components/ui/skeleton/index.ts';
	import { dayKey, dayLabel, formatTime, todayKey } from '#lib/format/date.ts';
	import { t } from '#lib/i18n/index.ts';
	import { glide } from '#lib/motion/pointer.ts';
	import type { NotificationFeedItem } from '#lib/server/interactions/service.ts';

	interface Props {
		/** Newest first; null while they load for the first time. */
		items: NotificationFeedItem[] | null;
		failed: boolean;
		open: boolean;
		onMarkAll: () => void;
		onRetry: () => void;
		onFollow: () => void;
	}

	let { items, failed, open, onMarkAll, onRetry, onFollow }: Props = $props();

	const KIND_ICONS = { like: Heart, comment: MessageCircle, reshare: Repeat2 } as const;

	let filter = $state<string>('all');
	let bodyEl = $state<HTMLElement | null>(null);
	/** The panel keeps its height while the filter changes, so the filter stays under the pointer. */
	let keptHeight = $state(0);
	$effect(() => {
		if (!open) {
			keptHeight = 0;
			filter = 'all';
		}
	});
	const gate = new SkeletonGate(() => open && items === null && !failed);

	const hasUnread = $derived(items?.some((item) => item.isUnread) ?? false);
	const shown = $derived((items ?? []).filter((item) => filter === 'all' || item.isUnread));
	const days = $derived.by(() => {
		const groups: { key: string; items: NotificationFeedItem[] }[] = [];
		for (const item of shown) {
			const key = dayKey(item.createdAt);
			if (groups.at(-1)?.key !== key) {
				groups.push({ key, items: [] });
			}
			groups.at(-1)!.items.push(item);
		}
		return groups;
	});

	/** The message around the name of who did it, wherever the language puts it. */
	function aroundName({ message, actorName }: NotificationFeedItem): [string, string, string] {
		const at = message.indexOf(actorName);
		return at < 0
			? [message, '', '']
			: [message.slice(0, at), actorName, message.slice(at + actorName.length)];
	}
</script>

<div class="head">
	<h2>{t('notif.label')}</h2>
	{#if hasUnread}
		<button type="button" class="mark-all" onclick={onMarkAll}>
			<CheckCheck class="size-3.5" aria-hidden="true" />
			{t('notif.markAll')}
		</button>
	{/if}
</div>

{#if failed && !items}
	<div class="note" role="status">
		<p>{t('notif.loadFailed')}</p>
		<button type="button" class="btn btn-subtle btn-sm" onclick={onRetry}>
			{t('common.retry')}
		</button>
	</div>
{:else if !items || gate.visible}
	<div class="skeletons" role="status">
		<span class="sr-only">{t('notif.loading')}</span>
		{#if gate.visible}
			{#each ['80%', '64%', '72%'] as width (width)}
				<div class="row" aria-hidden="true">
					<Skeleton class="size-8 shrink-0 rounded-full" />
					<div class="grid flex-1 gap-1.5 pt-0.5">
						<Skeleton class="h-3" style="inline-size: {width}" />
						<Skeleton class="h-2.5 w-2/5" />
					</div>
				</div>
			{/each}
		{/if}
	</div>
{:else}
	<div class="filter">
		<Segmented
			name="notification-filter"
			items={[
				{ value: 'all', label: t('notif.filterAll') },
				{ value: 'unread', label: t('notif.filterUnread') }
			]}
			bind:value={filter}
			onValueChange={() => (keptHeight = Math.max(keptHeight, bodyEl?.offsetHeight ?? 0))}
		/>
	</div>
	<div bind:this={bodyEl} class="body" style:min-block-size="{keptHeight}px">
		{#if shown.length === 0}
			<EmptyState
				size="sm"
				inset
				icon={filter === 'all' ? BellOff : CheckCheck}
				title={filter === 'all' ? t('notif.emptyAll') : t('notif.empty')}
			/>
		{:else}
			<div class="list">
				<div class="glide-list" {@attach glide('.row')}>
					<div class="glide-highlight" data-glide-highlight></div>
					{#each days as day (day.key)}
						<section aria-labelledby="notif-day-{day.key}">
							<h3 id="notif-day-{day.key}">{dayLabel(day.key, todayKey())}</h3>
							<ul role="list">
								{#each day.items as item (item.id)}
									{@const Icon = KIND_ICONS[item.kind]}
									{@const [before, name, after] = aroundName(item)}
									<li>
										<a href="/resources/{item.resourceId}" class="row glide-row" onclick={onFollow}>
											<span class="face">
												<MemberAvatar
													id={item.actorId}
													name={item.actorName}
													avatarAssetKey={item.actorAvatarAssetKey}
													class="size-8 text-[12px]"
												/>
												<span class="kind" data-kind={item.kind}>
													<Icon class="size-2.5" strokeWidth={2.5} aria-hidden="true" />
												</span>
											</span>
											<span class="text">
												<span class="message">{before}<strong>{name}</strong>{after}</span>
												<span class="about">
													<span class="truncate">{item.resourceTitle || item.resourceDomain}</span>
													<time datetime={item.createdAt}>{formatTime(item.createdAt)}</time>
												</span>
											</span>
											<span class="dot" class:is-read={!item.isUnread}>
												{#if item.isUnread}<span class="sr-only">{t('notif.unread')}</span>{/if}
											</span>
										</a>
									</li>
								{/each}
							</ul>
						</section>
					{/each}
				</div>
			</div>
		{/if}
	</div>
{/if}

<style>
	.head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		min-block-size: 48px;
		padding: 8px 8px 4px 16px;
	}

	h2 {
		font-size: 0.875rem;
		font-weight: 600;
		letter-spacing: -0.01em;
	}

	.mark-all {
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-block-size: 28px;
		padding: 0 8px;
		font-size: 0.75rem;
		color: var(--muted-foreground);
		border-radius: 7px;
	}

	.mark-all:hover {
		color: var(--foreground);
		background: var(--accent);
	}

	.filter {
		padding: 0 12px 10px;
		border-block-end: 1px solid var(--hairline);
	}

	.body {
		display: grid;
		align-content: safe center;
	}

	.list {
		align-self: start;
		max-block-size: min(60dvh, 30rem);
		padding: 0 6px 6px;
		overflow-y: auto;
		overscroll-behavior: contain;
	}

	/* The day stays in view while its rows pass under it. */
	h3 {
		position: sticky;
		inset-block-start: 0;
		z-index: 1;
		padding: 10px 10px 6px;
		font-size: 0.71875rem;
		font-weight: 500;
		color: var(--muted-foreground);
		background: var(--popover);
	}

	.row {
		display: flex;
		gap: 10px;
		padding: 8px 10px;
		color: var(--foreground);
		text-decoration: none;
	}

	.skeletons {
		min-block-size: 132px;
		padding: 4px 6px 10px;
	}

	.face {
		position: relative;
		flex: none;
		block-size: 32px;
	}

	.kind {
		position: absolute;
		inset-block-end: -3px;
		inset-inline-end: -4px;
		display: grid;
		place-items: center;
		inline-size: 17px;
		block-size: 17px;
		color: var(--muted-foreground);
		background: var(--popover);
		border: 1px solid var(--border);
		border-radius: 50%;
	}

	.kind[data-kind='like'] {
		color: var(--primary);
	}

	.text {
		display: grid;
		flex: 1 1 auto;
		gap: 2px;
		min-inline-size: 0;
		font-size: 0.8125rem;
		line-height: 1.4;
	}

	strong {
		font-weight: 600;
	}

	.about {
		display: flex;
		gap: 6px;
		min-inline-size: 0;
		font-size: 0.75rem;
		color: var(--muted-foreground);
	}

	.about time {
		flex: none;
		font-variant-numeric: tabular-nums;
	}

	.dot {
		flex: none;
		inline-size: 8px;
		block-size: 8px;
		margin-block-start: 6px;
		background: var(--primary);
		border-radius: 50%;
		transition:
			opacity var(--dur-base) var(--ease),
			scale var(--dur-base) var(--ease);
	}

	.dot.is-read {
		opacity: 0;
		scale: 0.4;
	}

	.note {
		display: grid;
		justify-items: center;
		gap: 10px;
		padding: 24px 16px 28px;
		font-size: 0.8125rem;
		color: var(--muted-foreground);
	}

	@media (pointer: coarse) {
		.mark-all {
			min-block-size: 40px;
		}
	}

	@media (forced-colors: active) {
		.dot {
			forced-color-adjust: none;
			background: Highlight;
		}
	}
</style>
