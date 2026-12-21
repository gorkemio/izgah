<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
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
</script>

{#snippet toastItem(toast: Toast)}
	<!-- svelte-ignore a11y_no_static_element_interactions -->
	<div
		class="toast"
		class:is-success={toast.tone === 'success'}
		class:is-error={toast.tone === 'error'}
		onmouseenter={() => toasts.pause(toast.id, 'hover')}
		onmouseleave={() => toasts.resume(toast.id, 'hover')}
		onfocusin={() => toasts.pause(toast.id, 'focus')}
		onfocusout={(event) => {
			const next = event.relatedTarget;
			if (next instanceof Node && event.currentTarget.contains(next)) {
				return;
			}
			toasts.resume(toast.id, 'focus');
		}}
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
{/snippet}

<div class="toaster">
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
	/* Above the tab bar on phones, bottom right from 768 px (izgah-ui-v6.md §7). */
	.toaster {
		position: fixed;
		inset-inline: var(--gutter);
		inset-block-end: calc(var(--tab-bar-h) + var(--space-4) + env(safe-area-inset-bottom, 0px));
		z-index: 60;
		display: grid;
		justify-items: center;
		gap: var(--space-2);
		pointer-events: none;
	}

	.toaster-group {
		display: grid;
		justify-items: inherit;
		gap: var(--space-2);
	}

	@media (min-width: 768px) {
		.toaster {
			inset-inline: auto var(--space-5);
			inset-block-end: var(--space-5);
			justify-items: end;
		}
	}

	.toaster-group:empty {
		display: none;
	}

	.toast {
		pointer-events: auto;
		display: inline-flex;
		align-items: center;
		gap: var(--space-2);
		max-inline-size: min(28rem, calc(100dvw - 2 * var(--gutter)));
		min-block-size: 44px;
		padding: var(--space-2) var(--space-2) var(--space-2) var(--space-3);
		font: var(--type-ui);
		color: var(--foreground);
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: 12px;
		box-shadow: var(--edge), var(--elevation-lg);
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
