<!-- A titled card of rows on the settings and admin screens (izgah-ui-v6.md §8). -->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		/** Without a title the rows carry the headings. */
		id?: string;
		title?: string;
		class?: string;
		children: Snippet;
	}

	let { id, title, class: className = '', children }: Props = $props();
</script>

<section class="panel {className}" aria-labelledby={title ? id : undefined}>
	{#if title}<h2 {id}>{title}</h2>{/if}
	{@render children()}
</section>

<style>
	.panel {
		min-inline-size: 0;
		padding-inline: 20px;
		background: var(--card);
		border: 1px solid var(--hairline);
		border-radius: var(--radius-2xl);
		box-shadow: var(--elevation-sm);
	}

	h2 {
		padding-block: 16px 2px;
		font: var(--type-section);
	}
</style>
