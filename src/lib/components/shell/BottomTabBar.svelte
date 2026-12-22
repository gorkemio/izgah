<!--
  Mobile tab bar (< 768px), docs/designs/izgah-ui-v6.md §7: a floating glass capsule. One pill slides
  to the current tab, whose icon fills in; the bar leaves while the page scrolls down and is back at
  the first move up. The rail navigation is display:none there, so exactly one "Ana gezinme" landmark
  exists at every width (izgah-ui-v2.md §12).

  Pill, icons and press adapted from xevrion/ui-lab src/lab/components/tab-bar.tsx (MIT, © 2026 Yash
  Bavadiya); found via https://21st.dev/@xevrion/components/xevrion-tab-bar
-->
<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { hideOnScroll } from '#lib/client/hide-on-scroll.ts';
	import { navigating, page } from '$app/state';
	import Inbox from '@lucide/svelte/icons/inbox';
	import Layers from '@lucide/svelte/icons/layers';
	import Plus from '@lucide/svelte/icons/plus';
	import Search from '@lucide/svelte/icons/search';
	import UserRound from '@lucide/svelte/icons/user-round';

	interface Props {
		onCompose: () => void;
	}

	let { onCompose }: Props = $props();

	/** The tab a path belongs to, by its column; the middle column is the share button. */
	function columnOf(path: string): number | null {
		if (path === '/') return 0;
		if (path.startsWith('/sections')) return 1;
		if (path === '/search') return 3;
		if (path.startsWith('/settings')) return 4;
		return null;
	}

	const current = $derived(columnOf(page.url.pathname));
	// The pill sets off with the tap, before the next page is there.
	const target = $derived(navigating.to ? columnOf(navigating.to.url.pathname) : current);
	let lastColumn = 0;
	const column = $derived.by(() => {
		lastColumn = target ?? lastColumn;
		return lastColumn;
	});

	function handleCompose(event: MouseEvent): void {
		event.preventDefault();
		onCompose();
	}
</script>

{#snippet tab(href: string, index: number, label: string, Icon: typeof Inbox)}
	<a {href} class="tab" aria-current={current === index ? 'page' : undefined}>
		<span class="tab-face">
			<Icon class="size-5" aria-hidden="true" />
			<span>{label}</span>
		</span>
	</a>
{/snippet}

<nav class="tab-bar glass" aria-label={t('nav.main')} {@attach hideOnScroll()}>
	<span class="tab-pill" class:is-shown={target !== null} style:--column={column} aria-hidden="true"
	></span>
	{@render tab('/', 0, t('nav.feed'), Inbox)}
	{@render tab('/sections', 1, t('nav.sections'), Layers)}
	<form method="GET" action="/" class="contents">
		<input type="hidden" name="compose" value="1" />
		<button type="submit" class="tab" aria-label={t('nav.shareLink')} onclick={handleCompose}>
			<span class="tab-face">
				<span class="grid size-11 place-items-center rounded-full bg-ink tactile">
					<Plus class="size-5" aria-hidden="true" />
				</span>
			</span>
			<span class="sr-only">{t('nav.share')}</span>
		</button>
	</form>
	{@render tab('/search', 3, t('nav.search'), Search)}
	{@render tab('/settings', 4, t('nav.profile'), UserRound)}
</nav>

<style>
	.tab-bar {
		display: none;
	}

	@media (max-width: 767px) {
		.tab-bar {
			position: fixed;
			inset-inline: max(12px, env(safe-area-inset-left, 0px))
				max(12px, env(safe-area-inset-right, 0px));
			inset-block-end: calc(8px + env(safe-area-inset-bottom, 0px));
			z-index: 40;
			display: grid;
			grid-template-columns: repeat(5, 1fr);
			max-inline-size: 26rem;
			block-size: 56px;
			margin-inline: auto;
			padding: 4px;
			border: 1px solid var(--glass-border);
			border-radius: 28px;
			box-shadow: var(--edge), var(--elevation-lg);
			transition: translate 280ms var(--ease-drawer);
		}

		.tab-bar:global([data-hidden]) {
			translate: 0 calc(100% + 16px + env(safe-area-inset-bottom, 0px));
		}

		/* Keep the bar from sitting on top of the virtual keyboard while typing, and keep it away
		   while a [data-draft] field holds text: tapping that form's submit button blurs the field,
		   and a returning bar would move the button out from under the finger. */
		:global(body:has(:is(input, textarea, select, [contenteditable='true']):focus)) .tab-bar,
		:global(body:has(textarea[data-draft]:not(:placeholder-shown))) .tab-bar {
			display: none;
		}
	}

	.tab-pill {
		position: absolute;
		inset-block: 4px;
		inset-inline-start: 4px;
		inline-size: calc((100% - 8px) / 5);
		background: color-mix(in oklab, var(--foreground) 8%, transparent);
		border-radius: 24px;
		opacity: 0;
		translate: calc(var(--column) * 100%) 0;
		transition:
			translate 300ms var(--ease-out),
			opacity var(--dur-fast) var(--ease);
	}

	.tab-pill.is-shown {
		opacity: 1;
	}

	.tab {
		position: relative;
		display: grid;
		place-items: center;
		min-inline-size: 0;
		font-size: 11px;
		line-height: 1.2;
		color: var(--muted-foreground);
		text-decoration: none;
		border-radius: 24px;
		transition: color var(--dur-fast) var(--ease);
	}

	.tab-face {
		display: grid;
		justify-items: center;
		gap: 3px;
	}

	.tab :global(svg) {
		fill: currentColor;
		fill-opacity: 0;
		transition: fill-opacity 200ms var(--ease);
	}

	.tab[aria-current='page'] {
		font-weight: 500;
		color: var(--foreground);
	}

	/* Filled in lightly, so the lines inside an icon stay visible. */
	.tab[aria-current='page'] :global(svg) {
		fill-opacity: 0.22;
	}

	@media (prefers-reduced-motion: no-preference) and (not (prefers-contrast: more)) and (not (forced-colors: active)) {
		.tab-face {
			transition: scale 150ms var(--ease-out);
		}

		.tab:active:not([data-effects='reduced'] *) .tab-face {
			scale: 0.96;
		}
	}

	@media (forced-colors: active) {
		.tab-pill {
			display: none;
		}

		.tab[aria-current='page'] {
			forced-color-adjust: none;
			background: Highlight;
			color: HighlightText;
		}
	}
</style>
