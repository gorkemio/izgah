<!--
  The picture of a link at its full size (izgah-ui-v6.md §8). The button covers the picture in the
  hero; the picture grows out of it and returns to it, moved by `transform` alone. A native modal
  dialog: Escape, the button and a click anywhere close it.
-->
<script lang="ts">
	import Maximize from '@lucide/svelte/icons/maximize-2';
	import X from '@lucide/svelte/icons/x';
	import { pictureSource } from '#lib/feed/picture.ts';
	import { t } from '#lib/i18n/index.ts';
	import { effectsReduced } from '#lib/motion/index.ts';
	import type { FeedResource } from '#lib/types/feed.ts';

	let { resource, label }: { resource: FeedResource; label: string } = $props();

	const picture = $derived(pictureSource(resource));

	let button = $state<HTMLButtonElement>();
	let dialog = $state<HTMLDialogElement>();
	let image = $state<HTMLImageElement>();
	let shown = $state(false);
	let closing = false;

	/** The large picture's place expressed from the small one: same centre, scaled by width. */
	function fromSmall(): Keyframe | null {
		if (!button || !image || effectsReduced()) return null;
		const small = button.getBoundingClientRect();
		const large = image.getBoundingClientRect();
		if (large.width === 0 || small.bottom < 0 || small.top > window.innerHeight) return null;
		const x = small.left + small.width / 2 - (large.left + large.width / 2);
		const y = small.top + small.height / 2 - (large.top + large.height / 2);
		return { transform: `translate(${x}px, ${y}px) scale(${small.width / large.width})` };
	}

	const timing = { duration: 280, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' };

	function open(): void {
		shown = true;
		closing = false;
		dialog?.showModal();
		const start = fromSmall();
		if (start) image?.animate([start, { transform: 'none' }], timing);
	}

	async function close(): Promise<void> {
		if (closing) return;
		closing = true;
		const end = fromSmall();
		if (end) {
			dialog?.classList.add('is-closing');
			await image
				?.animate([{ transform: 'none' }, end], { ...timing, duration: 200, fill: 'forwards' })
				.finished.catch(() => undefined);
		}
		dialog?.close();
	}

	function closed(): void {
		dialog?.classList.remove('is-closing');
		for (const animation of image?.getAnimations() ?? []) animation.cancel();
		shown = false;
	}
</script>

{#if picture}
	<button
		bind:this={button}
		type="button"
		class="zoom-open"
		aria-haspopup="dialog"
		aria-label={t('resource.enlarge')}
		onclick={open}
	>
		<span class="zoom-hint" aria-hidden="true"><Maximize class="size-4" /></span>
	</button>

	<!-- A click on the picture or beside it closes; the keyboard has Escape and the button. -->
	<dialog
		bind:this={dialog}
		class="zoom-dialog"
		aria-label={label}
		onclick={close}
		oncancel={(event) => {
			event.preventDefault();
			void close();
		}}
		onclose={closed}
	>
		{#if shown}
			<img
				bind:this={image}
				src={picture.src}
				srcset={picture.srcset}
				sizes="94vw"
				width={picture.width}
				height={picture.height}
				alt=""
			/>
		{/if}
		<button type="button" class="zoom-close" aria-label={t('common.close')}>
			<X class="size-5" aria-hidden="true" />
		</button>
	</dialog>
{/if}

<style>
	.zoom-open {
		position: absolute;
		inset: 0;
		z-index: 2;
		cursor: zoom-in;
		border-radius: var(--cover-radius);
	}

	.zoom-hint {
		position: absolute;
		inset-block-end: 10px;
		inset-inline-end: 10px;
		display: grid;
		place-items: center;
		inline-size: 34px;
		block-size: 34px;
		color: var(--foreground);
		background: var(--card);
		border-radius: var(--radius-md);
		box-shadow: var(--shadow-sm);
		transition: opacity var(--dur-base) var(--ease);
	}

	@media (hover: hover) and (pointer: fine) {
		.zoom-open:not(:hover, :focus-visible) .zoom-hint {
			opacity: 0;
		}
	}

	.zoom-dialog {
		max-inline-size: none;
		max-block-size: none;
		inline-size: 100vw;
		block-size: 100dvh;
		padding: 3vmin;
		background: transparent;
		border: 0;
		cursor: zoom-out;
	}

	.zoom-dialog[open] {
		display: grid;
		place-items: center;
	}

	.zoom-dialog::backdrop {
		background: color-mix(in oklab, var(--background) 88%, transparent);
		transition: opacity 200ms var(--ease);
	}

	.zoom-dialog:global(.is-closing)::backdrop {
		opacity: 0;
	}

	@starting-style {
		.zoom-dialog[open]::backdrop {
			opacity: 0;
		}
	}

	img {
		inline-size: auto;
		block-size: auto;
		max-inline-size: 94vw;
		max-block-size: 94dvh;
		border-radius: var(--radius-xl);
		box-shadow: var(--shadow-lg);
	}

	.zoom-close {
		position: fixed;
		inset-block-start: max(12px, env(safe-area-inset-top));
		inset-inline-end: 12px;
		display: grid;
		place-items: center;
		inline-size: 44px;
		block-size: 44px;
		color: var(--foreground);
		background: var(--card);
		border: 1px solid var(--border);
		border-radius: 999px;
		cursor: pointer;
	}
</style>
