<!--
  A count whose digits roll to their new value (izgah-ui-v6.md §17.2). Every digit is a strip of ten
  that CSS moves; the server already renders it in the right place, and only digits that change move.
  Assistive technology gets the plain number.

  Places counted from the right, so the ones stay the ones when a digit is added, follow
  assistant-ui/assistant-ui packages/ui/src/components/react/ui/base/number-roll.tsx (MIT, © 2026
  AgentbaseAI Inc.); found via https://21st.dev/@assistant-ui/components/aui-number-roll
-->
<script lang="ts">
	import { cn } from '#lib/utils.ts';

	interface Props {
		value: number;
		format?: (value: number) => string;
		/** The number is already in the name of its button: nothing to read here. */
		decorative?: boolean;
		class?: string;
	}

	let { value, format = String, decorative = false, class: className }: Props = $props();

	const text = $derived(format(value));
	const places = $derived(
		[...text].map((char, index, all) => ({ char, place: all.length - index }))
	);
</script>

<span class={cn('tabular-nums', className)}>
	<span aria-hidden="true">
		{#each places as { char, place } (place)}{#if char >= '0' && char <= '9'}<span
					class="roll"
					style:--digit={char}
				>
					<span>{char}</span>
				</span>{:else}{char}{/if}{/each}
	</span>{#if !decorative}<span class="sr-only">{text}</span>{/if}
</span>

<style>
	.roll {
		position: relative;
		display: inline-block;
		overflow: clip;
	}

	/* Holds the digit's width and baseline, and is what a copy of the page contains. */
	.roll > span {
		visibility: hidden;
	}

	.roll::before {
		content: '0\A 1\A 2\A 3\A 4\A 5\A 6\A 7\A 8\A 9';
		position: absolute;
		inset: 0 0 auto;
		white-space: pre;
		translate: 0 calc(var(--digit) * -1lh);
		transition: translate 360ms var(--ease-out);
	}
</style>
