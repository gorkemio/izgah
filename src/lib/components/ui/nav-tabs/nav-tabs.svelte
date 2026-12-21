<!--
  Navigation tabs (izgah-ui-v6.md §17.2): page links marked with `aria-current`, not tab roles. A
  hover pill appears under the pointer. The underline's two edges follow their own springs, the edge
  facing the new link leading, so the line stretches toward it and then gathers under it; it moves
  with transforms only (translate and scale). The server draws the underline under the current link,
  and the measured one takes over after hydration.

  Adapted from xevrion/ui-lab src/lab/components/sliding-tabs.tsx (MIT, © 2026 Yash Bavadiya);
  found via https://21st.dev/@xevrion/components/xevrion-sliding-tabs
-->
<script lang="ts" module>
	export interface NavTabItem {
		href: string;
		label: string;
		current: boolean;
		/** A short count after the label, with the sentence a screen reader hears instead. */
		badge?: { text: string; label: string } | null;
	}
</script>

<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { navigating } from '$app/state';
	import { effectsReduced } from '#lib/motion/index.ts';
	import { Settle } from '#lib/motion/settle.svelte.ts';
	import { cn } from '#lib/utils.js';

	interface Props {
		items: readonly NavTabItem[];
		class?: string;
	}

	let { items, class: className }: Props = $props();

	// Settle times of the two edges, as in the source: the edge facing the new link lands within
	// 200 ms, the far edge lets go later and catches up by about 340 ms.
	const LEAD = 200;
	const TAIL = 340;

	const left = new Settle();
	const right = new Settle();

	let rail = $state<HTMLElement | null>(null);
	let ready = $state(false);
	let pending = $state<string | null>(null);

	const targetHref = $derived(pending ?? items.find((item) => item.current)?.href ?? null);

	function linkFor(href: string | null): HTMLAnchorElement | null {
		if (!rail || href === null) {
			return null;
		}
		return (
			[...rail.querySelectorAll<HTMLAnchorElement>('a[data-nav-tab]')].find(
				(link) => link.getAttribute('href') === href
			) ?? null
		);
	}

	function moveTo(href: string | null, instant: boolean) {
		const link = linkFor(href);
		if (!link) {
			return;
		}
		const nextLeft = link.offsetLeft;
		const nextRight = link.offsetLeft + link.offsetWidth;
		if (instant || effectsReduced()) {
			left.set(nextLeft, 0);
			right.set(nextRight, 0);
			return;
		}
		if (nextLeft === left.target && nextRight === right.target) {
			return;
		}
		const rightward = nextRight > right.target;
		left.set(nextLeft, rightward ? TAIL : LEAD);
		right.set(nextRight, rightward ? LEAD : TAIL);
	}

	// Only the target and the element drive this; reading the springs here would re-run it with
	// their new targets and swap the leading edge mid-move.
	$effect(() => {
		const href = targetHref;
		if (!rail) {
			return;
		}
		untrack(() => {
			moveTo(href, !ready);
			ready = true;
		});
	});

	// Links change width with the viewport and the language, so the line re-fits without moving.
	$effect(() => {
		const el = rail;
		if (!el || typeof ResizeObserver === 'undefined') {
			return;
		}
		const observer = new ResizeObserver(() => untrack(() => moveTo(targetHref, true)));
		observer.observe(el);
		return () => observer.disconnect();
	});

	// A followed link moves the line at once; the next page settles it.
	$effect(() => {
		if (navigating.to) {
			return;
		}
		void tick().then(() => {
			pending = null;
		});
	});

	function follow(event: MouseEvent, href: string) {
		const plain =
			event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
		if (plain && !event.defaultPrevented) {
			pending = href;
		}
	}
</script>

<div class={cn('nav-tabs', className)} data-ready={ready ? '' : undefined} bind:this={rail}>
	<ul role="list" class="nav-tabs-list">
		{#each items as item (item.href)}
			<li class="nav-tabs-item">
				<a
					href={item.href}
					class="nav-tab"
					data-nav-tab
					aria-current={item.current ? 'page' : undefined}
					onclick={(event) => follow(event, item.href)}
				>
					<span class="nav-tab-label">{item.label}</span>
					{#if item.badge}
						<span class="nav-tab-badge" aria-hidden="true">{item.badge.text}</span>
						<span class="sr-only">{item.badge.label}</span>
					{/if}
				</a>
			</li>
		{/each}
	</ul>
	<span
		class="nav-tabs-line"
		aria-hidden="true"
		style:translate="{left.current}px 0"
		style:scale="{Math.max(right.current - left.current, 0)} 1"
	></span>
</div>

<style>
	.nav-tabs {
		position: relative;
		overflow-x: auto;
		border-block-end: 1px solid var(--border);
		scrollbar-width: none;
		overscroll-behavior-inline: contain;
	}

	.nav-tabs::-webkit-scrollbar {
		display: none;
	}

	.nav-tabs-list {
		display: flex;
		gap: var(--space-1);
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.nav-tabs-item {
		flex: none;
	}

	.nav-tab {
		position: relative;
		display: inline-flex;
		align-items: center;
		gap: 6px;
		min-block-size: 2.5rem;
		padding-inline: var(--space-3);
		/* The server's underline, until the measured one takes over (and always in forced colours). */
		border-block-end: 2px solid transparent;
		color: var(--muted-foreground);
		font-size: var(--text-small);
		line-height: var(--text-small--line-height);
		font-weight: 500;
		white-space: nowrap;
		text-decoration: none;
		transition: color var(--dur-fast) var(--ease-out);
	}

	.nav-tab:hover,
	.nav-tab[aria-current='page'] {
		color: var(--foreground);
		text-decoration: none;
	}

	.nav-tab[aria-current='page'] {
		border-block-end-color: var(--foreground);
	}

	.nav-tabs[data-ready] .nav-tab[aria-current='page'] {
		border-block-end-color: transparent;
	}

	/* The hover pill floats inside the link, clear of the underline. */
	.nav-tab::before {
		content: '';
		position: absolute;
		inset: 6px 0;
		border-radius: var(--radius-sm);
		background: var(--muted);
		opacity: 0;
		transition: opacity 100ms var(--ease-out);
	}

	@media (hover: hover) {
		.nav-tab:hover::before {
			opacity: 1;
			transition-duration: 150ms;
		}
	}

	.nav-tab-label,
	.nav-tab-badge {
		position: relative;
	}

	/* Only the label presses in, so the measured box stays still. */
	@media (prefers-reduced-motion: no-preference) and (not (prefers-contrast: more)) and (not (forced-colors: active)) {
		.nav-tab-label {
			transition: scale var(--dur-press) var(--ease-out);
		}

		.nav-tab:active:not([data-effects='reduced'] *) .nav-tab-label {
			scale: 0.97;
		}
	}

	.nav-tab-badge {
		padding-inline: 6px;
		border-radius: 9999px;
		background: var(--muted);
		color: var(--muted-foreground);
		font-size: var(--text-meta);
		line-height: var(--text-meta--line-height);
		font-variant-numeric: tabular-nums;
	}

	.nav-tabs-line {
		position: absolute;
		inset-block-end: 0;
		inset-inline-start: 0;
		display: none;
		inline-size: 1px;
		block-size: 2px;
		background: var(--foreground);
		transform-origin: 0 0;
		pointer-events: none;
	}

	.nav-tabs[data-ready] .nav-tabs-line {
		display: block;
	}

	@media (pointer: coarse) {
		.nav-tab {
			min-block-size: 2.75rem;
		}
	}

	@media (forced-colors: active) {
		.nav-tabs[data-ready] .nav-tab[aria-current='page'] {
			border-block-end-color: Highlight;
		}

		.nav-tabs[data-ready] .nav-tabs-line {
			display: none;
		}
	}
</style>
