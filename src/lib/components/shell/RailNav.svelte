<!--
  The rail's navigation (izgah-ui-v6.md §7, §18.4). Under a mouse one highlight glides between the
  rows; the jade line beside the current page stretches to the next one as soon as its link is
  followed. The server draws the line beside the current row, and the measured one takes over after
  hydration (motion/pointer.ts, motion/edge-line.svelte.ts).
-->
<script lang="ts">
	import { tick, untrack } from 'svelte';
	import { navigating, page } from '$app/state';
	import Award from '@lucide/svelte/icons/award';
	import Inbox from '@lucide/svelte/icons/inbox';
	import Layers from '@lucide/svelte/icons/layers';
	import Shield from '@lucide/svelte/icons/shield';
	import SectionMark from '#lib/components/sections/SectionMark.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { EdgeLine } from '#lib/motion/edge-line.svelte.ts';
	import { glide } from '#lib/motion/pointer.ts';

	interface SectionLink {
		id: string;
		slug: string;
		name: string;
		tone: number | null;
		icon: string | null;
	}

	interface Props {
		sections: SectionLink[];
		/** Links per section id; a section without any is missing. */
		counts: Record<string, number>;
		isAdmin: boolean;
	}

	let { sections, counts, isAdmin }: Props = $props();

	const line = new EdgeLine();
	let nav = $state<HTMLElement | null>(null);
	let ready = $state(false);
	/** The row of the link being followed, until its page is there. */
	let pending = $state<HTMLElement | null>(null);
	let marked = $state(false);

	const pathname = $derived(page.url.pathname);

	function settle(instant: boolean): void {
		const row = pending ?? nav?.querySelector<HTMLElement>('a[aria-current="page"]') ?? null;
		if (!nav || !row) {
			marked = false;
			return;
		}
		const top = row.getBoundingClientRect().top - nav.getBoundingClientRect().top;
		line.moveTo(top + 8, top + row.offsetHeight - 8, instant || !marked);
		marked = true;
	}

	$effect(() => {
		void pathname;
		void pending;
		if (!nav) {
			return;
		}
		untrack(() => {
			settle(!ready);
			ready = true;
		});
	});

	// Sections come and go and the text size changes; the line re-fits without moving.
	$effect(() => {
		if (!nav) {
			return;
		}
		const observer = new ResizeObserver(() => untrack(() => settle(true)));
		observer.observe(nav);
		return () => observer.disconnect();
	});

	$effect(() => {
		if (!navigating.to) {
			void tick().then(() => {
				pending = null;
			});
		}
	});

	function follow(event: MouseEvent): void {
		const plain =
			event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
		const row = event.target instanceof Element ? event.target.closest('a') : null;
		if (plain && row) {
			pending = row;
		}
	}
</script>

<!-- svelte-ignore a11y_click_events_have_key_events, a11y_no_noninteractive_element_interactions -->
<nav
	bind:this={nav}
	aria-label={t('nav.main')}
	class="rail-nav glide-list mt-3 flex flex-col gap-px max-md:hidden"
	data-ready={ready ? '' : undefined}
	onclick={follow}
	{@attach glide('.rail-row')}
>
	<span class="glide-highlight" data-glide-highlight aria-hidden="true"></span>
	<a href="/" class="rail-row" aria-current={pathname === '/' ? 'page' : undefined}>
		<Inbox class="size-[15px] shrink-0" aria-hidden="true" />
		<span>{t('nav.feed')}</span>
	</a>
	<a href="/picks" class="rail-row" aria-current={pathname === '/picks' ? 'page' : undefined}>
		<Award class="size-[15px] shrink-0" aria-hidden="true" />
		<span>{t('nav.picks')}</span>
	</a>

	<p class="mt-4 mb-1 px-2.5 text-[11px] font-medium text-muted-foreground" aria-hidden="true">
		{t('nav.sections')}
	</p>
	<ul role="list" class="flex flex-col gap-px">
		{#each sections as section (section.id)}
			{@const sectionPath = `/sections/${section.slug}`}
			{@const count = counts[section.id] ?? 0}
			<li>
				<a
					href={sectionPath}
					class="rail-row"
					aria-current={pathname === sectionPath ? 'page' : undefined}
				>
					<SectionMark {section} size={20} class="-mx-[3px]" />
					<span class="truncate">{section.name}</span>
					{#if count > 0}
						<span class="rail-count" aria-hidden="true">{count}</span>
						<span class="sr-only">{t('nav.sectionCount', { count })}</span>
					{/if}
				</a>
			</li>
		{/each}
		<li>
			<a
				href="/sections"
				class="rail-row"
				aria-current={pathname === '/sections' ? 'page' : undefined}
			>
				<Layers class="size-3.5 shrink-0" aria-hidden="true" />
				<span>{t('nav.allSections')}</span>
			</a>
		</li>
	</ul>

	{#if isAdmin}
		<a
			href="/admin/users"
			class="rail-row mt-3"
			aria-current={pathname.startsWith('/admin') ? 'page' : undefined}
		>
			<Shield class="size-[15px] shrink-0" aria-hidden="true" />
			<span>{t('nav.admin')}</span>
		</a>
	{/if}
	<span
		class="rail-line"
		class:is-shown={marked}
		aria-hidden="true"
		style:translate="0 {line.start}px"
		style:scale="1 {line.size}"
	></span>
</nav>

<style>
	.rail-row {
		position: relative;
		display: flex;
		align-items: center;
		gap: 10px;
		min-block-size: 32px;
		padding-inline: 10px;
		font-size: 13px;
		letter-spacing: -0.005em;
		color: var(--muted-foreground);
		text-decoration: none;
		border-radius: var(--radius-lg);
		transition: color var(--dur-fast) var(--ease);
	}

	.rail-row:hover {
		color: var(--foreground);
	}

	.rail-row[aria-current='page'] {
		font-weight: 500;
		color: var(--sidebar-accent-foreground);
		background: var(--sidebar-accent);
	}

	.rail-nav:not([data-glide='on']) .rail-row:hover,
	.rail-nav .glide-highlight {
		background: var(--sidebar-accent);
	}

	/* The server's line, until the measured one takes over. */
	.rail-row[aria-current='page']::before,
	.rail-line {
		position: absolute;
		inset-inline-start: -8px;
		inline-size: 2px;
		background: var(--primary);
	}

	.rail-row[aria-current='page']::before {
		content: '';
		inset-block: 8px;
	}

	.rail-nav[data-ready] .rail-row::before {
		content: none;
	}

	.rail-line {
		inset-block-start: 0;
		block-size: 1px;
		opacity: 0;
		transform-origin: 0 0;
		pointer-events: none;
		transition: opacity var(--dur-fast) var(--ease);
	}

	.rail-line.is-shown {
		opacity: 1;
	}

	.rail-count {
		margin-inline-start: auto;
		font-size: 11px;
		font-weight: 400;
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
	}

	@media (pointer: coarse) {
		.rail-row {
			min-block-size: 44px;
		}
	}

	@media (forced-colors: active) {
		.rail-line {
			background: Highlight;
		}
	}
</style>
