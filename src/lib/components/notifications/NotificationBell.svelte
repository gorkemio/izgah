<!--
  The bell: its count, the poll behind it and the panel it opens (izgah-ui-v6.md §17.2). Opening the
  panel is reading, so the count leaves at once; the dots in the list stay until it closes, and only
  then is everything it showed marked read.

  Adapted from xevrion/ui-lab components/ui/notification-bell.tsx (MIT, © 2026 Yash Bavadiya); found
  via https://21st.dev/@xevrion/components/xevrion-notification-bell
-->
<script lang="ts">
	import Bell from '@lucide/svelte/icons/bell';
	import PopoverPanel from '#lib/components/platform/PopoverPanel.svelte';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { startVisibilityPoller } from '#lib/client/visibility-poller.ts';
	import { t } from '#lib/i18n/index.ts';
	import { effectsReduced } from '#lib/motion/index.ts';
	import NumberRoll from '#lib/motion/NumberRoll.svelte';
	import type {
		NotificationFeedItem,
		NotificationListResult
	} from '#lib/server/interactions/service.ts';

	const POLL_INTERVAL_MS = 60_000;
	const VISIBILITY_MIN_ELAPSED_MS = 15_000;
	/** Swings that die away: a bell needs several beats to read as ringing. */
	const SWING = ['0deg', '14deg', '-12deg', '8deg', '-5deg', '2deg', '0deg'];

	let unreadCount = $state(0);
	let open = $state(false);
	/** The panel's list; null until it has loaded once. */
	let items = $state.raw<NotificationFeedItem[] | null>(null);
	let loadError = $state(false);
	let bellEl = $state<HTMLElement | null>(null);
	/** The newest notification so far; undefined until the first poll. */
	let newestAt: string | undefined;
	/** Raised by every change made here, so an answer from before it is dropped. */
	let epoch = 0;

	const badge = $derived(open ? 0 : unreadCount);
	const label = $derived(badge > 0 ? t('notif.labelUnread', { count: badge }) : t('notif.label'));

	type PanelModule = typeof import('./NotificationPanel.svelte');
	let panelModule = $state<Promise<PanelModule> | null>(null);

	async function request(query = '', init: RequestInit = {}): Promise<Response> {
		const response = await fetch(`/api/internal/notifications${query}`, {
			...init,
			headers: { Accept: 'application/json', ...init.headers }
		});
		if (!response.ok) {
			throw new Error(`notifications answered ${response.status}`);
		}
		return response;
	}

	async function poll(): Promise<void> {
		const asked = epoch;
		try {
			const data = (await (await request()).json()) as NotificationListResult;
			if (asked !== epoch) {
				return;
			}
			unreadCount = data.unreadCount;
			const newest = data.notifications[0];
			if (newest && newestAt !== undefined && newest.createdAt > newestAt) {
				ring(newest.message);
				if (open) {
					void load();
				}
			}
			newestAt =
				newest && newest.createdAt > (newestAt ?? '') ? newest.createdAt : (newestAt ?? '');
		} catch {
			// The next poll tries again; the panel reports its own failures.
		}
	}

	function ring(message: string): void {
		toasts.announce(message);
		if (!effectsReduced()) {
			bellEl?.animate(
				SWING.map((rotate) => ({ rotate })),
				{ duration: 500, easing: 'ease-in-out' }
			);
		}
	}

	async function load(): Promise<void> {
		const asked = epoch;
		try {
			const data = (await (await request('?scope=all')).json()) as NotificationListResult;
			if (asked === epoch) {
				items = data.notifications;
				unreadCount = data.unreadCount;
			}
			loadError = false;
		} catch {
			loadError = true;
		}
	}

	/** Marks what the panel has shown as read; what arrives after the newest of it stays unread. */
	async function markSeen(): Promise<void> {
		const shown = items;
		if (!shown?.some((item) => item.isUnread)) {
			return;
		}
		const before = unreadCount;
		epoch += 1;
		items = shown.map((item) => ({ ...item, isUnread: false }));
		unreadCount = 0;
		try {
			const response = await request('', {
				method: 'POST',
				headers: { 'Content-Type': 'application/json' },
				body: JSON.stringify({ markAll: true, upTo: shown[0]?.createdAt }),
				// Opening a notification leaves the page.
				keepalive: true
			});
			unreadCount = ((await response.json()) as { unreadCount: number }).unreadCount;
		} catch {
			// Not confirmed: they are still unread (F16).
			items = shown;
			unreadCount = before;
		}
	}

	function warmUp(): void {
		panelModule ??= import('./NotificationPanel.svelte').catch((error: unknown) => {
			panelModule = null;
			throw error;
		});
	}

	let wasOpen = false;
	$effect(() => {
		if (open === wasOpen) {
			return;
		}
		wasOpen = open;
		if (open) {
			warmUp();
			void load();
		} else {
			void markSeen();
		}
	});

	$effect(() => {
		const poller = startVisibilityPoller({
			intervalMs: POLL_INTERVAL_MS,
			minElapsedOnVisibleMs: VISIBILITY_MIN_ELAPSED_MS,
			immediate: true,
			run: poll
		});
		return () => poller.stop();
	});
</script>

<PopoverPanel
	id="notification-bell-popover"
	bind:open
	iconOnly
	triggerLabel={label}
	triggerProps={{ onpointerenter: warmUp, onfocus: warmUp }}
	triggerClass="relative flex items-center gap-2.5 rounded-lg border-0 p-0 text-muted-foreground transition-colors hover:bg-sidebar-accent/70 hover:text-foreground max-md:size-9 max-md:justify-center md:min-h-8 md:w-full md:justify-start md:px-2.5 pointer-coarse:min-h-11 data-open:bg-sidebar-accent data-open:text-foreground"
	panelClass="notification-panel"
	panelLabel={t('notif.label')}
	placement="beside"
>
	{#snippet trigger()}
		<span bind:this={bellEl} class="bell shrink-0">
			<Bell class="size-[15px] max-md:size-[18px]" aria-hidden="true" />
		</span>
		<span class="text-[13px] tracking-[-0.005em] max-md:sr-only">{t('notif.label')}</span>
		{#if badge > 0}
			<span class="notification-badge" aria-hidden="true">
				<NumberRoll value={badge} decorative />
			</span>
		{/if}
	{/snippet}
	{#snippet children({ close })}
		{#if panelModule}
			{#await panelModule then { default: NotificationPanel }}
				<NotificationPanel
					{items}
					failed={loadError}
					{open}
					onMarkAll={() => void markSeen()}
					onRetry={() => void load()}
					onFollow={close}
				/>
			{:catch}
				<p class="px-4 py-6 text-center text-[13px] text-muted-foreground" role="status">
					{t('notif.loadFailed')}
				</p>
			{/await}
		{/if}
	{/snippet}
</PopoverPanel>

<style>
	/* It swings from where a bell hangs. */
	.bell {
		transform-origin: 50% 12%;
	}

	.notification-badge {
		display: grid;
		place-items: center;
		min-inline-size: 18px;
		block-size: 18px;
		margin-inline-start: auto;
		padding-inline: 5px;
		font-size: 0.6875rem;
		font-weight: 600;
		line-height: 18px;
		color: var(--primary-foreground);
		background: var(--primary);
		border-radius: 9px;
	}

	@media (prefers-reduced-motion: no-preference) {
		:global(:root:not([data-effects='reduced'])) .notification-badge {
			transition:
				scale 300ms var(--ease-settle),
				opacity var(--dur-fast) linear;

			@starting-style {
				scale: 0.6;
				opacity: 0;
			}
		}
	}

	/* On the top bar the count sits on the bell's shoulder, cut out of it by a ring. */
	@media (max-width: 767px) {
		.notification-badge {
			position: absolute;
			inset-block-start: 1px;
			inset-inline-end: 0;
			min-inline-size: 16px;
			block-size: 16px;
			padding-inline: 4px;
			font-size: 0.625rem;
			line-height: 16px;
			box-shadow: 0 0 0 2px var(--background);
		}
	}

	:global(.notification-panel) {
		inline-size: 23rem;
		padding: 0;
		overflow: hidden;
	}
</style>
