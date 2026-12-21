<!--
  The header of a dialog (izgah-ui-v6.md §2): the title, which names the dialog through its id, and
  the close button. Confirmation dialogs keep their own title and Cancel button.
-->
<script lang="ts">
	import { cn } from '#lib/utils.ts';
	import DialogClose from './DialogClose.svelte';

	interface Props {
		titleId: string;
		title: string;
		level?: 2 | 3;
		/** The close button's accessible name; "Close" by default. */
		closeLabel?: string;
		onclose: () => void;
		class?: string;
	}

	let { titleId, title, level = 2, closeLabel, onclose, class: className }: Props = $props();
</script>

<header class={cn('dialog-head mb-4 flex items-start justify-between gap-3', className)}>
	<svelte:element
		this={`h${level}`}
		id={titleId}
		class="min-w-0 pt-0.5 text-section text-balance text-foreground"
	>
		{title}
	</svelte:element>
	<DialogClose class="-me-1.5 -mt-0.5" label={closeLabel} onclick={onclose} />
</header>
