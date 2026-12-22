<!--
  The toasts (izgah-ui-v6.md §7, §17.2): the newest in front, up to two behind it. Under the pointer
  or with focus inside the stack fans out and every toast waits. The depth and the fan-out follow
  Sonner (MIT, © 2023 Emil Kowalski); the code is our own.
-->
<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { DURATION, motionFade } from '#lib/motion/index.ts';
	import { toasts, type Toast, type ToastTone } from '#lib/client/toast.svelte.ts';
	import CircleCheck from '@lucide/svelte/icons/circle-check';
	import CircleExclamationPoint from '@lucide/svelte/icons/circle-exclamation-point';
	import Info from '@lucide/svelte/icons/info';
	import type { LucideIcon } from '@lucide/svelte';

	// An icon per tone (izgah-ui-v6.md §7); neutral messages have none.
	const TONE_ICONS: Partial<Record<ToastTone, LucideIcon>> = {
		success: CircleCheck,
		error: CircleExclamationPoint,
		info: Info
	};

	const statusToasts = $derived(toasts.items.filter((item) => item.tone !== 'error'));
	const errorToasts = $derived(toasts.items.filter((item) => item.tone === 'error'));

	/** Space between fanned-out toasts. */
	const GAP = 8;

	let toasterEl = $state<HTMLElement | null>(null);
	let hovered = $state(false);
	let focused = $state(false);
	const heights = $state<Record<number, number>>({});
	const widths = $state<Record<number, number>>({});

	const expanded = $derived((hovered || focused) && toasts.items.length > 1);
	const frontId = $derived(toasts.items.at(-1)?.id ?? 0);

	/** Where a toast stands: how many are in front of it and how high it rises when fanned out. */
	function place(id: number): { depth: number; rise: number } {
		const newer = toasts.items.slice(toasts.items.findIndex((item) => item.id === id) + 1);
		return {
			depth: newer.length,
			rise: newer.reduce((sum, item) => sum + (heights[item.id] ?? 0) + GAP, 0)
		};
	}

	// The whole stack waits while it is being read, also a toast that arrives meanwhile.
	$effect(() => {
		for (const { id } of toasts.items) {
			if (hovered) toasts.pause(id, 'hover');
			else toasts.resume(id, 'hover');
			if (focused) toasts.pause(id, 'focus');
			else toasts.resume(id, 'focus');
		}
		if (toasts.items.length === 0) {
			hovered = false;
			focused = false;
		}
	});
</script>

<!-- A finger has no hover: a tap on the stack fans it out, a tap elsewhere folds it again. -->
<svelte:window
	onpointerdown={(event) => {
		if (event.pointerType === 'touch') {
			hovered = event.target instanceof Node && Boolean(toasterEl?.contains(event.target));
		}
	}}
/>

{#snippet toastItem(toast: Toast)}
	{@const { depth, rise } = place(toast.id)}
	<div
		class="toast"
		class:is-success={toast.tone === 'success'}
		class:is-error={toast.tone === 'error'}
		class:is-behind={depth > 0 && !expanded}
		style:--depth={depth}
		style:--rise="{rise}px"
		style:--front-width="{widths[frontId] ?? 0}px"
		style:--front-height="{heights[frontId] ?? 0}px"
		out:motionFade={{ duration: DURATION.fast }}
	>
		<div
			class="toast-body"
			bind:offsetHeight={heights[toast.id]}
			bind:offsetWidth={widths[toast.id]}
		>
			{#if TONE_ICONS[toast.tone]}
				{@const Icon = TONE_ICONS[toast.tone]!}
				<Icon class="toast-icon" aria-hidden="true" />
			{/if}
			<span class="toast-message">{toast.message}</span>
			{#if toast.action && 'href' in toast.action}
				<a href={toast.action.href} class="toast-action">{toast.action.label}</a>
			{:else if toast.action}
				{@const onClick = toast.action.onClick}
				<button
					type="button"
					class="toast-action"
					onclick={() => {
						toasts.dismiss(toast.id);
						onClick();
					}}
				>
					{toast.action.label}
				</button>
			{/if}
			<button
				type="button"
				class="toast-close"
				aria-label={t('toast.close')}
				onclick={() => toasts.dismiss(toast.id)}
			>
				{t('common.close')}
			</button>
		</div>
	</div>
{/snippet}

<!-- svelte-ignore a11y_no_static_element_interactions -->
<div
	bind:this={toasterEl}
	class="toaster"
	class:is-expanded={expanded}
	onpointerenter={(event) => {
		if (event.pointerType !== 'touch') hovered = true;
	}}
	onpointerleave={(event) => {
		if (event.pointerType !== 'touch') hovered = false;
	}}
	onfocusin={() => (focused = true)}
	onfocusout={(event) => {
		focused =
			event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget);
	}}
>
	<div class="toaster-group" role="status" aria-live="polite" aria-atomic="false">
		{#each statusToasts as toast (toast.id)}
			{@render toastItem(toast)}
		{/each}
	</div>
	<div class="toaster-group" role="alert" aria-live="assertive" aria-atomic="true">
		{#each errorToasts as toast (toast.id)}
			{@render toastItem(toast)}
		{/each}
	</div>
</div>
<p class="visually-hidden" aria-live="polite">{toasts.announcement}</p>

<style>
	/* Above the tab bar on phones, bottom right from 768 px (izgah-ui-v6.md §7). The toasts of both
	   live regions share one stack, so they hang from the same edge. */
	.toaster {
		position: fixed;
		inset-inline: var(--gutter);
		inset-block-end: calc(var(--tab-bar-h) + var(--space-4) + env(safe-area-inset-bottom, 0px));
		z-index: 60;
		block-size: 0;
		pointer-events: none;
	}

	@media (min-width: 768px) {
		.toaster {
			inset-inline: auto var(--space-5);
			inset-block-end: var(--space-5);
			inline-size: min(28rem, calc(100dvw - 2 * var(--gutter)));
		}
	}

	.toast {
		position: absolute;
		inset-inline: 0;
		inset-block-end: 0;
		z-index: calc(3 - var(--depth));
		inline-size: fit-content;
		max-inline-size: 100%;
		margin-inline: auto;
		font: var(--type-ui);
		color: var(--foreground);
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: 12px;
		box-shadow: var(--edge), var(--elevation-lg);
		transform-origin: 50% 100%;
		translate: 0 calc(var(--depth) * -10px);
		scale: calc(1 - var(--depth) * 0.05);
		pointer-events: auto;
		transition:
			translate var(--dur-pane) var(--ease-out),
			scale var(--dur-pane) var(--ease-out),
			opacity var(--dur-fast) linear;

		@starting-style {
			opacity: 0;
			translate: 0 24px;
		}
	}

	@media (min-width: 768px) {
		.toast {
			margin-inline: auto 0;
		}
	}

	.toast-body {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-block-size: 44px;
		padding: var(--space-2) var(--space-2) var(--space-2) var(--space-3);
		transition: opacity var(--dur-fast) linear;
	}

	/* Behind the front toast only an edge shows: as wide and as high as the front one, and empty. */
	.toast.is-behind {
		inline-size: calc(var(--front-width) + 2px);
		max-block-size: calc(var(--front-height) + 2px);
		overflow: clip;
	}

	.is-behind .toast-body {
		opacity: 0;
	}

	.is-expanded .toast {
		translate: 0 calc(var(--rise) * -1);
		scale: 1;
	}

	/* The gaps belong to the stack, so the pointer can cross them. */
	.is-expanded .toast::after {
		content: '';
		position: absolute;
		inset: 100% 0 auto;
		block-size: 10px;
	}

	/* The icon carries the tone; the message stays at full contrast. */
	.toast :global(.toast-icon) {
		flex: none;
		inline-size: 1rem;
		block-size: 1rem;
		color: var(--muted-foreground);
	}

	.toast.is-success :global(.toast-icon) {
		color: var(--success);
	}

	.toast.is-error {
		border-color: color-mix(in oklab, var(--destructive) 35%, var(--border));
	}

	.toast.is-error :global(.toast-icon) {
		color: var(--destructive);
	}

	.toast-message {
		min-inline-size: 0;
		overflow-wrap: anywhere;
	}

	.toast-action {
		color: var(--link);
		font: inherit;
		font-weight: 600;
		white-space: nowrap;
		text-decoration-color: currentColor;
	}

	button.toast-action {
		min-block-size: 28px;
		padding: 0 var(--space-1);
		background: transparent;
		border: 0;
		cursor: pointer;
	}

	/* Close as a word (izgah-ui-v4 §1): the visible label sits inside the accessible name. */
	.toast-close {
		flex: none;
		min-block-size: 28px;
		padding: 0 var(--space-1);
		font: var(--type-hint);
		color: var(--muted-foreground);
		background: transparent;
		border: 0;
		text-decoration: underline;
		text-decoration-color: var(--input);
		text-underline-offset: 0.2em;
		cursor: pointer;
	}

	.toast-close:hover {
		color: var(--foreground);
		text-decoration-color: currentColor;
	}

	@media (pointer: coarse) {
		.toast-close {
			min-block-size: 44px;
		}
	}

	@media (forced-colors: active) {
		.toast {
			border: 2px solid CanvasText;
			box-shadow: none;
		}

		.toast :global(.toast-icon) {
			color: CanvasText;
		}
	}
</style>
