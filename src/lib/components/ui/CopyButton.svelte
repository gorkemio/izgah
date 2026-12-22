<!--
  Copies a text and answers in the button itself (izgah-ui-v6.md §17.2): the icon turns into a check,
  or into a cross when the browser refuses, and back after two seconds. "Copy" and "Copied" share one
  cell, so nothing beside the button moves.

  States adapted from ddoemonn/interior components/interior/copy-button.tsx (MIT, © 2026 ozzy); found
  via https://21st.dev/@ddoemonn/components/copy-button
-->
<script lang="ts">
	import Check from '@lucide/svelte/icons/check';
	import Copy from '@lucide/svelte/icons/copy';
	import X from '@lucide/svelte/icons/x';
	import { copyText } from '#lib/client/copy.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { t } from '#lib/i18n/index.ts';

	interface Props {
		text: string;
		/** Said to screen readers afterwards; the default speaks of a link. */
		announce?: { copied: string; failed: string };
		/** Accessible name, for example with the title of the link. */
		label: string;
		class?: string;
		iconClass?: string;
		/** Class of the printed word, for buttons that hide it where there is no room. */
		wordClass?: string;
	}

	let { text, label, announce, class: className = '', iconClass, wordClass }: Props = $props();

	const SHOWN_MS = 2000;

	let status = $state<'idle' | 'copied' | 'failed'>('idle');
	let timer: ReturnType<typeof setTimeout> | undefined;

	$effect(() => () => clearTimeout(timer));

	const states = $derived([
		{ id: 'idle', icon: Copy, label: t('common.copy') },
		{ id: 'copied', icon: Check, label: t('error.copied') },
		{ id: 'failed', icon: X, label: t('common.copyFailed') }
	] as const);

	async function copy(): Promise<void> {
		clearTimeout(timer);
		status = (await copyText(text)) ? 'copied' : 'failed';
		toasts.announce(
			status === 'copied'
				? (announce?.copied ?? t('link.copied'))
				: (announce?.failed ?? t('link.copyFailed'))
		);
		timer = setTimeout(() => (status = 'idle'), SHOWN_MS);
	}
</script>

<button type="button" class={className} aria-label={label} data-status={status} onclick={copy}>
	<span class="states">
		{#each states as state (state.id)}
			{@const Icon = state.icon}
			<span class="state" class:is-shown={state.id === status} aria-hidden={state.id !== status}>
				<Icon class={iconClass} aria-hidden="true" />
				<span class={wordClass}>{state.label}</span>
			</span>
		{/each}
	</span>
</button>

<style>
	.states {
		position: relative;
		display: inline-grid;
	}

	.state {
		display: inline-flex;
		grid-area: 1 / 1;
		align-items: center;
		justify-content: start;
		gap: 0.375rem;
		opacity: 0;
		visibility: hidden;
		transition:
			opacity var(--dur-fast) linear,
			visibility 0s linear var(--dur-fast);
	}

	/* The rare one takes no part in the width. */
	.state:last-child {
		position: absolute;
		white-space: nowrap;
	}

	.state :global(svg) {
		scale: 0.6;
		transition: scale var(--dur-pop) var(--ease-out);
	}

	.state.is-shown {
		opacity: 1;
		visibility: visible;
		transition-delay: 0s;
	}

	.state.is-shown :global(svg) {
		scale: 1;
	}

	[data-status='copied'] .is-shown :global(svg) {
		color: var(--success);
	}

	[data-status='failed'] .is-shown :global(svg) {
		color: var(--destructive);
	}
</style>
