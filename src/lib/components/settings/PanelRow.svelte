<!-- One setting: its name and what it does, then the control beside it (below it on phones). -->
<script lang="ts">
	import type { Snippet } from 'svelte';

	interface Props {
		title: string;
		/** Id of the title, for a control that is named by it. */
		titleId?: string;
		/** The title is a heading: rows of a panel without its own title. */
		heading?: boolean;
		/** The title is the label of this control. */
		for?: string;
		hint?: string;
		hintId?: string;
		children: Snippet;
	}

	let { title, titleId, heading, for: controlId, hint, hintId, children }: Props = $props();
</script>

<div class="panel-row">
	<div class="info">
		{#if controlId}
			<label for={controlId}>{title}</label>
		{:else if heading}
			<h2 id={titleId}>{title}</h2>
		{:else}
			<p id={titleId}>{title}</p>
		{/if}
		{#if hint}<p class="hint" id={hintId}>{hint}</p>{/if}
	</div>
	<div class="control">{@render children()}</div>
</div>

<style>
	.panel-row {
		display: grid;
		gap: var(--space-3);
		padding-block: 18px;
		border-block-end: 1px solid var(--hairline);
	}

	.panel-row:last-child {
		border-block-end: 0;
	}

	.info {
		display: grid;
		align-content: start;
		gap: 4px;
	}

	.info > :first-child {
		font: var(--type-ui);
		font-weight: 600;
	}

	.hint {
		font: var(--type-hint);
		color: var(--muted-foreground);
	}

	.control {
		min-inline-size: 0;
	}

	@media (min-width: 768px) {
		.panel-row {
			grid-template-columns: 240px minmax(0, 1fr);
			gap: var(--space-5);
		}
	}
</style>
