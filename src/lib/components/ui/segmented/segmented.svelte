<!--
  Segmented control (izgah-ui-v6.md §17.2): one choice among a few, either as links that keep their
  URL (the feed filter) or as radios inside a form (the search scope). The columns share one width,
  so the thumb and a second label layer inside it move in opposite directions with transforms alone,
  and the text under the thumb changes colour exactly at its edge. CSS places the thumb from the
  current link or the checked radio, so it is right on the server and before hydration.

  Adapted from ddoemonn/interior components/interior/segmented-control.tsx (MIT, © 2026 ozzy);
  found via https://21st.dev/@ddoemonn/components/segmented-control
-->
<script lang="ts" module>
	export interface SegmentedItem {
		value: string;
		label: string;
		/** Give every item an href to render links; without one the items are radios. */
		href?: string;
	}
</script>

<script lang="ts">
	import { tick } from 'svelte';
	import { navigating } from '$app/state';
	import { cn } from '#lib/utils.js';

	interface Props {
		items: readonly SegmentedItem[];
		/** The current choice: the page's value for links, the checked radio for radios. */
		value?: string | null;
		/** The radio group's name (radios only). */
		name?: string;
		onValueChange?: (value: string) => void;
		class?: string;
	}

	let { items, value = $bindable(null), name, onValueChange, class: className }: Props = $props();

	const links = $derived(items.length > 0 && items.every((item) => item.href !== undefined));
	const activeIndex = $derived(items.findIndex((item) => item.value === value));

	// A followed link moves the thumb at once; the new page, or a navigation that ends without
	// one, hands the position back to the current link.
	let pending = $state<number | null>(null);

	$effect(() => {
		void value;
		pending = null;
	});

	$effect(() => {
		if (navigating.to) {
			return;
		}
		void tick().then(() => {
			pending = null;
		});
	});

	function follow(event: MouseEvent, index: number) {
		const plain =
			event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
		if (plain && !event.defaultPrevented) {
			pending = index;
		}
	}

	function choose(next: string) {
		value = next;
		onValueChange?.(next);
	}

	// Radios already move with the arrow keys and keep one tab stop; Home and End jump to the ends.
	function onkeydown(event: KeyboardEvent) {
		if (event.key !== 'Home' && event.key !== 'End') {
			return;
		}
		const radios = [
			...(event.currentTarget as HTMLElement).querySelectorAll<HTMLInputElement>(
				'input[type="radio"]:not(:disabled)'
			)
		];
		const target = event.key === 'Home' ? radios[0] : radios.at(-1);
		if (target) {
			event.preventDefault();
			target.focus();
			target.click();
		}
	}
</script>

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	class={cn('segmented', className)}
	data-empty={activeIndex === -1 && pending === null ? '' : undefined}
	style:--count={items.length}
	style:--index={pending ?? undefined}
	onkeydown={links ? undefined : onkeydown}
>
	<div class="seg-body">
		<ul role="list" class="seg-list">
			{#each items as item, index (item.value)}
				<li class="seg-cell">
					{#if links}
						<a
							href={item.href}
							class="seg-item"
							aria-current={item.value === value ? 'page' : undefined}
							onclick={(event) => follow(event, index)}
						>
							{item.label}
						</a>
					{:else}
						<label class="seg-item">
							<input
								type="radio"
								{name}
								value={item.value}
								checked={item.value === value}
								class="seg-radio"
								onchange={() => choose(item.value)}
							/>
							{item.label}
						</label>
					{/if}
				</li>
			{/each}
		</ul>
		<div class="seg-thumb" aria-hidden="true">
			<div class="seg-mask">
				<div class="seg-copy">
					{#each items as item (item.value)}
						<span class="seg-item">{item.label}</span>
					{/each}
				</div>
			</div>
		</div>
	</div>
</div>

<style>
	.segmented {
		--index: 0;
		--dir: 1;
		display: inline-block;
		padding: 2px;
		border: 1px solid var(--hairline);
		/* Concentric with the thumb: its radius plus the padding and the border. */
		border-radius: calc(var(--radius-md) + 3px);
		background: var(--muted);
	}

	.segmented:dir(rtl) {
		--dir: -1;
	}

	/* The thumb follows the current link or the checked radio (up to eight items). */
	.segmented:has(.seg-list > :nth-child(2) :is([aria-current='page'], :checked)) {
		--index: 1;
	}
	.segmented:has(.seg-list > :nth-child(3) :is([aria-current='page'], :checked)) {
		--index: 2;
	}
	.segmented:has(.seg-list > :nth-child(4) :is([aria-current='page'], :checked)) {
		--index: 3;
	}
	.segmented:has(.seg-list > :nth-child(5) :is([aria-current='page'], :checked)) {
		--index: 4;
	}
	.segmented:has(.seg-list > :nth-child(6) :is([aria-current='page'], :checked)) {
		--index: 5;
	}
	.segmented:has(.seg-list > :nth-child(7) :is([aria-current='page'], :checked)) {
		--index: 6;
	}
	.segmented:has(.seg-list > :nth-child(8) :is([aria-current='page'], :checked)) {
		--index: 7;
	}

	.seg-body {
		position: relative;
	}

	/* Equal columns: every item takes the widest label's width. */
	.seg-list,
	.seg-copy {
		display: grid;
		grid-auto-flow: column;
		grid-auto-columns: 1fr;
		margin: 0;
		padding: 0;
		list-style: none;
	}

	.seg-cell {
		display: flex;
	}

	.seg-item {
		position: relative;
		display: flex;
		flex: 1;
		align-items: center;
		justify-content: center;
		min-block-size: 1.75rem;
		/* A narrow host can tighten the segments with --seg-pad. */
		padding-inline: var(--seg-pad, 0.75rem);
		border-radius: var(--radius-md);
		font-size: var(--text-small);
		line-height: var(--text-small--line-height);
		font-weight: 500;
		white-space: nowrap;
		color: var(--muted-foreground);
		text-decoration: none;
		cursor: pointer;
		user-select: none;
		transition: color var(--dur-fast) var(--ease-out);
	}

	.seg-list .seg-item:hover {
		color: var(--foreground);
		text-decoration: none;
	}

	/* The radio covers its label, so a click anywhere on the segment lands on it. */
	.seg-radio {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}

	/* Focus rings sit inside the segments, so the track's scrolling never clips them. */
	.seg-list a.seg-item:focus-visible,
	.seg-list .seg-item:has(.seg-radio:focus-visible) {
		outline: 2px solid transparent;
		outline-offset: -2px;
		box-shadow: inset 0 0 0 2px var(--primary);
	}

	.seg-thumb {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		inline-size: calc(100% / var(--count));
		overflow: hidden;
		border-radius: var(--radius-md);
		background: var(--card);
		box-shadow: var(--shadow-sm);
		pointer-events: none;
		translate: calc(var(--index) * var(--dir) * 100%) 0;
		transition:
			translate var(--dur-panel) var(--ease-out),
			opacity var(--dur-fast) var(--ease-out);
	}

	/* The current item is under the thumb, so the thumb draws its focus ring. */
	.segmented:has(.seg-list :is([aria-current='page'], :checked):focus-visible) .seg-thumb {
		outline: 2px solid transparent;
		outline-offset: -2px;
		box-shadow:
			inset 0 0 0 2px var(--primary),
			var(--shadow-sm);
	}

	.segmented[data-empty] .seg-thumb {
		opacity: 0;
	}

	.seg-mask {
		position: absolute;
		inset: 0;
		translate: calc(var(--index) * var(--dir) * -100%) 0;
		transition: translate var(--dur-panel) var(--ease-out);
	}

	.seg-copy {
		position: absolute;
		inset-block: 0;
		inset-inline-start: 0;
		inline-size: calc(var(--count) * 100%);
	}

	.seg-copy .seg-item {
		color: var(--foreground);
	}

	@media (pointer: coarse) {
		.seg-item {
			min-block-size: 2.75rem;
		}
	}

	/* Outlines, not borders: a border would shift the label copy inside the thumb. */
	@media (prefers-contrast: more) {
		.seg-thumb {
			outline: 1px solid var(--foreground);
			outline-offset: -1px;
		}
	}

	@media (forced-colors: active) {
		.seg-thumb {
			outline: 2px solid Highlight;
			outline-offset: -2px;
		}
	}
</style>
