<!--
  A button and the panel it opens, on the native Popover API: the panel lives in the top layer, closes
  on a click outside or Escape and returns focus to the button. It opens from the button's corner
  (izgah-ui-v6.md §6).
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import type { HTMLButtonAttributes } from 'svelte/elements';

	interface Props {
		id?: string;
		triggerLabel: string;
		/** The label is not printed on the button, so it becomes its accessible name. */
		iconOnly?: boolean;
		triggerClass?: string;
		triggerProps?: Pick<HTMLButtonAttributes, 'onpointerenter' | 'onfocus'>;
		panelClass?: string;
		/** Names the panel as a dialog; menus of a few actions need no name. */
		panelLabel?: string;
		/**
		 * `menu` hangs below the button from its end edge, `above` stands on its start edge, `beside`
		 * opens to its right and falls back to `menu` below 768 px.
		 */
		placement?: 'menu' | 'above' | 'beside';
		open?: boolean;
		trigger?: Snippet;
		children: Snippet<[{ close: () => void }]>;
	}

	let {
		id,
		triggerLabel,
		iconOnly = false,
		triggerClass = '',
		triggerProps = {},
		panelClass = '',
		panelLabel,
		placement = 'menu',
		open = $bindable(false),
		trigger,
		children
	}: Props = $props();

	const rawUid = $props.id();
	const safeUid = rawUid.replace(/[^a-zA-Z0-9_-]/g, '-');
	const panelId = $derived(id ?? `popover-panel-${safeUid}`);
	const safePanelId = $derived(panelId.replace(/[^a-zA-Z0-9_-]/g, '-'));
	const anchorName = $derived(`--anchor-${safePanelId}`);

	let triggerEl = $state<HTMLButtonElement | null>(null);
	let panelEl = $state<HTMLDivElement | null>(null);
	let detachOpenListeners: (() => void) | null = null;

	/** How far the trigger may scroll away before its panel closes, in pixels. */
	const SCROLL_SLACK = 24;

	function closePopover(): void {
		if (panelEl && typeof panelEl.hidePopover === 'function') {
			try {
				panelEl.hidePopover();
			} catch {
				// Popover already closed
			}
		}
	}

	function positionFallbackPanel(): void {
		if (!triggerEl || !panelEl || typeof CSS === 'undefined') {
			return;
		}
		if (CSS.supports('position-area', 'block-end')) {
			panelEl.style.left = '';
			panelEl.style.top = '';
			return;
		}

		const padding = 8;
		const gap = 6;
		const anchor = triggerEl.getBoundingClientRect();
		// The panel may still be scaled down by its opening, so its layout size counts.
		const { offsetWidth: width, offsetHeight: height } = panelEl;
		const beside = placement === 'beside' && window.innerWidth >= 768;

		let left = anchor.right - width;
		let top = anchor.bottom + gap;
		if (beside) {
			left = anchor.right + gap;
			top = anchor.top;
		} else if (placement === 'above') {
			left = anchor.left;
			top = anchor.top - height - gap;
		} else {
			if (left < padding) {
				left = anchor.left;
			}
			if (top + height > window.innerHeight - padding && anchor.top - height - gap >= padding) {
				top = anchor.top - height - gap;
			}
		}
		left = Math.max(padding, Math.min(left, window.innerWidth - width - padding));
		top = Math.max(padding, Math.min(top, window.innerHeight - height - padding));

		panelEl.style.left = `${Math.round(left)}px`;
		panelEl.style.top = `${Math.round(top)}px`;
	}

	/** The corner next to the button, so the panel grows out of it wherever it was placed. */
	function setOrigin(): void {
		if (!triggerEl || !panelEl) {
			return;
		}
		const anchor = triggerEl.getBoundingClientRect();
		const panel = panelEl.getBoundingClientRect();
		const x = anchor.left + anchor.width / 2 < panel.left + panel.width / 2 ? 'left' : 'right';
		const y = anchor.top + anchor.height / 2 < panel.top + panel.height / 2 ? 'top' : 'bottom';
		panelEl.style.transformOrigin = `${y} ${x}`;
	}

	function clearOpenListeners(): void {
		if (detachOpenListeners) {
			detachOpenListeners();
			detachOpenListeners = null;
		}
	}

	function armOpenListeners(): void {
		if (detachOpenListeners || !panelEl) {
			return;
		}
		const currentPanel = panelEl;
		const openedAt = triggerEl?.getBoundingClientRect().top ?? 0;
		// Only real movement closes the panel: the event of a scroll that ended just before the click
		// arrives after it opened, and a trackpad may still drift by a few pixels.
		const handleScroll = (event: Event) => {
			if (event.target instanceof Node && currentPanel.contains(event.target)) {
				return;
			}
			const moved = Math.abs((triggerEl?.getBoundingClientRect().top ?? 0) - openedAt);
			if (moved > SCROLL_SLACK) {
				closePopover();
			} else {
				positionFallbackPanel();
			}
		};
		const handleResize = () => {
			positionFallbackPanel();
		};

		window.addEventListener('scroll', handleScroll, { passive: true, capture: true });
		window.addEventListener('resize', handleResize, { passive: true });
		detachOpenListeners = () => {
			window.removeEventListener('scroll', handleScroll, true);
			window.removeEventListener('resize', handleResize);
		};
	}

	function handleBeforeToggle(event: Event): void {
		const toggleEvent = event as ToggleEvent;
		if (toggleEvent.newState === 'open') {
			armOpenListeners();
		} else {
			clearOpenListeners();
		}
	}

	function handleToggle(event: Event): void {
		const toggleEvent = event as ToggleEvent;
		if (toggleEvent.newState === 'open') {
			armOpenListeners();
			positionFallbackPanel();
			setOrigin();
			open = true;
		} else {
			clearOpenListeners();
			open = false;
			if (panelEl) {
				panelEl.style.left = '';
				panelEl.style.top = '';
			}
		}
	}

	// A page that closes its panel through `open`, for example after a navigation.
	$effect(() => {
		if (!open) {
			closePopover();
		}
	});

	$effect(() => {
		return () => {
			clearOpenListeners();
		};
	});
</script>

<button
	bind:this={triggerEl}
	type="button"
	popovertarget={panelId}
	class="popover-trigger {triggerClass}"
	aria-label={iconOnly ? triggerLabel : undefined}
	data-open={open ? '' : undefined}
	style="--popover-anchor: {anchorName};"
	{...triggerProps}
>
	{#if trigger}
		{@render trigger()}
	{:else}
		{triggerLabel}
	{/if}
</button>

<div
	bind:this={panelEl}
	id={panelId}
	popover="auto"
	role={panelLabel ? 'dialog' : undefined}
	aria-label={panelLabel}
	data-placement={placement}
	class="popover-panel {panelClass}"
	style="--popover-anchor: {anchorName};"
	onbeforetoggle={handleBeforeToggle}
	ontoggle={handleToggle}
>
	{@render children({ close: closePopover })}
</div>

<style>
	/* Defaults a caller's class always wins over: no specificity, and in the layer below utilities. */
	@layer components {
		:where(.popover-trigger) {
			display: inline-flex;
			align-items: center;
			justify-content: center;
			gap: var(--space-2);
			min-inline-size: 36px;
			min-block-size: 36px;
			padding: 0 var(--space-2);
			font: var(--type-ui);
			color: var(--foreground);
			background: transparent;
			border: 1px solid var(--input);
			border-radius: 6px;
			cursor: pointer;
			transition:
				background-color var(--dur-fast) var(--ease),
				border-color var(--dur-fast) var(--ease);
		}

		:where(.popover-trigger:hover) {
			background: var(--muted);
		}

		@media (pointer: coarse) {
			:where(.popover-trigger) {
				min-inline-size: 44px;
				min-block-size: 44px;
			}
		}
	}

	@supports (position-area: block-end) {
		.popover-trigger {
			anchor-name: var(--popover-anchor);
		}
	}
</style>
