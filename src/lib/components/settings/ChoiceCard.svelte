<!--
  One option of a radio group as a card with a picture (izgah-ui-v6.md §8). The native radio lies over
  the whole card, so the card is the target, and the keyboard and the forms work as they always do.
-->
<script lang="ts">
	import type { Snippet } from 'svelte';
	import Check from '@lucide/svelte/icons/check';

	interface Props {
		name: string;
		value: string;
		checked: boolean;
		label: string;
		hint?: string;
		lang?: string;
		onchange?: (event: Event & { currentTarget: HTMLInputElement }) => void;
		/** The picture above the label. */
		children?: Snippet;
	}

	let { name, value, checked, label, hint, lang, onchange, children }: Props = $props();

	const id = $props.id();
</script>

<div class="choice">
	<input
		id="{id}-input"
		type="radio"
		{name}
		{value}
		{lang}
		{checked}
		{onchange}
		aria-describedby={hint ? `${id}-hint` : undefined}
	/>
	{#if children}<div class="picture">{@render children()}</div>{/if}
	<div class="words">
		<label for="{id}-input" {lang}>{label}</label>
		<span class="tick" aria-hidden="true"><Check class="size-3" strokeWidth={3} /></span>
		{#if hint}<p id="{id}-hint">{hint}</p>{/if}
	</div>
</div>

<style>
	.choice {
		position: relative;
		display: grid;
		align-content: start;
		min-inline-size: 0;
		padding: 6px;
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: 14px;
		transition: border-color var(--dur-fast) var(--ease);
	}

	input {
		position: absolute;
		inset: 0;
		z-index: 1;
		inline-size: auto;
		block-size: auto;
		margin: 0;
		appearance: none;
		border-radius: inherit;
		cursor: pointer;
	}

	.choice:hover {
		border-color: var(--input);
	}

	.choice:has(:checked) {
		border-color: var(--primary);
		box-shadow: 0 0 0 1px var(--primary);
	}

	.picture {
		overflow: hidden;
		border: 1px solid var(--hairline);
		border-radius: 9px;
	}

	.words {
		display: grid;
		grid-template-columns: minmax(0, 1fr) auto;
		align-items: center;
		min-block-size: 32px;
		padding: 5px 6px 3px;
	}

	label {
		font: var(--type-ui);
	}

	.words p {
		grid-column: 1 / -1;
		margin: 2px 0 4px;
		font: var(--type-hint);
		color: var(--muted-foreground);
	}

	.tick {
		display: grid;
		place-items: center;
		inline-size: 18px;
		block-size: 18px;
		color: var(--primary-foreground);
		background: var(--primary);
		border-radius: 50%;
		opacity: 0;
		transform: scale(0.6);
		transition:
			opacity var(--dur-fast) var(--ease),
			transform var(--dur-fast) var(--ease);
	}

	.choice:has(:checked) .tick {
		opacity: 1;
		transform: none;
	}

	@media (pointer: coarse) {
		.words {
			min-block-size: 40px;
		}
	}

	@media (forced-colors: active) {
		.choice:has(:checked) {
			outline: 3px solid Highlight;
		}
	}
</style>
