<!-- The close button of a dialog (izgah-ui-v6.md §2): an X with the dialog's own accessible name. -->
<script lang="ts">
	import X from '@lucide/svelte/icons/x';
	import { Button } from '#lib/components/ui/button/index.ts';
	import { t } from '#lib/i18n/index.ts';
	import { cn } from '#lib/utils.ts';

	interface Props {
		/** The accessible name; "Close" by default. */
		label?: string;
		onclick: () => void;
		class?: string;
	}

	let { label, onclick, class: className }: Props = $props();
</script>

<Button
	type="button"
	variant="ghost"
	size="icon-sm"
	class={cn('dialog-close shrink-0 text-muted-foreground pointer-coarse:size-11', className)}
	aria-label={label ?? t('common.close')}
	{onclick}
>
	<X aria-hidden="true" />
</Button>
