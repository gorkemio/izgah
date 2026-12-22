<!--
  The deck of large covers at the top of the home page (izgah-ui-v6.md §18.2): the newest curator
  picks with their notes, or the week's most discussed link while there are none. The track is a
  native scroll-snap scroller, one card per page; the covers turn with the scroll position where the
  browser has scroll-driven animations and stand still everywhere else.

  Adapted from educlopez/smoothui packages/smoothui/components/coverflow-carousel (MIT, © 2024 Eduardo
  Calvo); found via https://21st.dev/@educalvolpz/components/coverflow-carousel
-->
<script module lang="ts">
	/** The card the visitor left the deck at, so that Back finds the opened cover in its place. */
	let leftAt = 0;
</script>

<script lang="ts">
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Award from '@lucide/svelte/icons/award';
	import ChevronLeft from '@lucide/svelte/icons/chevron-left';
	import ChevronRight from '@lucide/svelte/icons/chevron-right';
	import Flame from '@lucide/svelte/icons/flame';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import LinkCover from '#lib/components/media/LinkCover.svelte';
	import SiteIcon from '#lib/components/media/SiteIcon.svelte';
	import MemberAvatar from '#lib/components/member/MemberAvatar.svelte';
	import { linkTint } from '#lib/feed/tint.ts';
	import { formatShortDate } from '#lib/format/date.ts';
	import { linkTitle } from '#lib/format/title.ts';
	import { t } from '#lib/i18n/index.ts';
	import { effectsReduced } from '#lib/motion/index.ts';
	import { tilt } from '#lib/motion/pointer.ts';
	import type { FeedResource } from '#lib/types/feed.ts';
	import type { CuratorPickStrip } from '#lib/types/picks.ts';
	import type { PopularLink } from '#lib/types/summary.ts';

	interface Props {
		picks: CuratorPickStrip;
		/** Shown while there are no picks. */
		fallback: PopularLink | null;
	}

	let { picks, fallback }: Props = $props();

	interface Slide {
		id: string;
		resource: FeedResource;
		note: string | null;
		pick: CuratorPickStrip['items'][number] | null;
	}

	const isPicks = $derived(picks.items.length > 0);
	const slides = $derived<Slide[]>(
		isPicks
			? picks.items.map((pick) => ({
					id: pick.id,
					resource: pick.resource,
					note: pick.note,
					pick
				}))
			: fallback
				? [{ id: fallback.resource.id, resource: fallback.resource, note: null, pick: null }]
				: []
	);

	let track = $state<HTMLElement | null>(null);
	let position = $state(leftAt);
	const active = $derived(Math.min(position, slides.length - 1));
	const tint = $derived(slides[active] ? linkTint(slides[active].resource) : undefined);

	/** Where a running scroll will end, so quick presses add up. */
	let target: number | null = null;
	let settle: ReturnType<typeof setTimeout> | undefined;

	function handleScroll(): void {
		if (!track) return;
		position = leftAt = Math.round(track.scrollLeft / track.clientWidth);
		clearTimeout(settle);
		settle = setTimeout(() => {
			target = null;
		}, 120);
	}

	$effect(() => {
		if (track && leftAt > 0) {
			track.scrollTo({ left: leftAt * track.clientWidth, behavior: 'instant' });
		}
	});

	function goTo(index: number): void {
		if (!track || index < 0 || index >= slides.length) return;
		target = index;
		track.scrollTo({
			left: index * track.clientWidth,
			behavior: effectsReduced() ? 'auto' : 'smooth'
		});
		toasts.announce(
			`${t('deck.position', { index: index + 1, total: slides.length })}: ${linkTitle(slides[index]!.resource)}`
		);
	}

	const step = (by: number) => goTo((target ?? active) + by);

	function handleKeydown(event: KeyboardEvent): void {
		if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;
		if (event.key === 'ArrowRight' || event.key === 'ArrowLeft') {
			event.preventDefault();
			step(event.key === 'ArrowRight' ? 1 : -1);
		}
	}
</script>

{#if slides.length > 0}
	<!-- Arrow keys work from any control inside, as in the ARIA carousel pattern. -->
	<!-- svelte-ignore a11y_no_noninteractive_element_interactions -->
	<section
		class="deck tint-surface"
		class:has-many={slides.length > 1}
		aria-labelledby="picks-strip-heading"
		aria-roledescription={slides.length > 1 ? t('deck.carousel') : undefined}
		style:--tint={tint}
		onkeydown={slides.length > 1 ? handleKeydown : undefined}
	>
		<header class="deck-head">
			<h2 id="picks-strip-heading">
				{#if isPicks}
					<Award aria-hidden="true" />{t('picks.title')}
				{:else}
					<Flame aria-hidden="true" />{t('home.topOfWeek')}
				{/if}
			</h2>
			{#if isPicks}
				<a href="/picks" class="deck-all">
					{t('picks.viewAll')}
					<span class="tabular-nums">{picks.total}</span>
					<ArrowRight aria-hidden="true" />
				</a>
			{/if}
		</header>

		{#if slides.length > 1}
			<div class="deck-controls">
				<button
					type="button"
					class="deck-step"
					aria-label={t('deck.previous')}
					aria-disabled={active === 0}
					onclick={() => step(-1)}
				>
					<ChevronLeft aria-hidden="true" />
				</button>
				<div class="deck-markers">
					{#each slides as slide, index (slide.id)}
						<button
							type="button"
							class="deck-marker"
							aria-label={t('deck.position', { index: index + 1, total: slides.length })}
							aria-current={index === active ? 'true' : undefined}
							onclick={() => goTo(index)}
						>
							<span></span>
						</button>
					{/each}
				</div>
				<button
					type="button"
					class="deck-step"
					aria-label={t('deck.next')}
					aria-disabled={active === slides.length - 1}
					onclick={() => step(1)}
				>
					<ChevronRight aria-hidden="true" />
				</button>
			</div>
		{/if}

		<div class="deck-track" bind:this={track} onscroll={handleScroll}>
			{#each slides as { id, resource, note, pick }, index (id)}
				{@const title = linkTitle(resource)}
				<div
					class="deck-slide"
					class:is-active={index === active}
					role="group"
					id="pick-{id}"
					data-resource-id={resource.id}
					aria-roledescription={slides.length > 1 ? t('deck.slide') : undefined}
					aria-label={slides.length > 1
						? t('deck.position', { index: index + 1, total: slides.length })
						: title}
					style:--tint={linkTint(resource)}
				>
					<div class="deck-fan">
						<div class="deck-cover" {@attach tilt()}>
							<a href="/resources/{resource.id}" tabindex="-1" aria-hidden="true" data-link-cover>
								<LinkCover
									{resource}
									ratio="1200 / 630"
									sizes="(min-width: 840px) 420px, calc(100vw - 80px)"
									eager={index === 0}
								/>
							</a>
						</div>
					</div>
					<div class="deck-text">
						<p class="deck-site">
							<SiteIcon domain={resource.domain} assetKey={resource.siteIconAssetKey} />
							<span>{resource.siteName || resource.domain}</span>
						</p>
						<h3>
							<a
								href={resource.canonicalUrl}
								target="_blank"
								rel="noopener noreferrer"
								data-link-title
								class="content-link"
							>
								{title}
							</a>
						</h3>
						{#if note}
							<blockquote>{note}</blockquote>
						{:else if resource.description}
							<p class="deck-description">{resource.description}</p>
						{/if}
						<p class="deck-by">
							{#if pick}
								<MemberAvatar
									id={pick.curator.id}
									name={pick.curator.name}
									avatarAssetKey={pick.curator.avatarAssetKey}
									class="size-6 text-[10px]"
								/>
								<span>{t('picks.pickedBy', { name: pick.curator.name })}</span>
								<time datetime={pick.createdAt}>{formatShortDate(pick.createdAt)}</time>
							{/if}
							<a
								href="/resources/{resource.id}#comments"
								class="deck-comments"
								aria-label={t('comment.countLabel', { count: resource.commentCount, title })}
							>
								<MessageCircle aria-hidden="true" />
								<span class="tabular-nums">{resource.commentCount}</span>
							</a>
						</p>
					</div>
				</div>
			{/each}
		</div>
	</section>
{/if}

<style>
	.deck {
		container: deck / inline-size;
		position: relative;
		display: grid;
		grid-template-rows: auto 1fr;
		min-inline-size: 0;
		overflow: clip;
		background: var(--tint-ground);
		border: 1px solid var(--tint-line);
		border-radius: var(--radius-2xl);
		box-shadow: var(--elevation-sm);
		transition:
			background-color var(--dur-pane) var(--ease),
			border-color var(--dur-pane) var(--ease);
	}

	.deck-head {
		display: flex;
		align-items: center;
		justify-content: space-between;
		gap: 12px;
		padding: 14px 16px 0;
	}

	.deck-head h2 {
		display: flex;
		align-items: center;
		gap: 7px;
		font-size: 13px;
		font-weight: 600;
		letter-spacing: -0.005em;
	}

	.deck-head h2 :global(svg) {
		inline-size: 16px;
		block-size: 16px;
		color: var(--tint-mark);
		transition: color var(--dur-pane) var(--ease);
	}

	.deck-all {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		margin-inline-end: -6px;
		padding: 3px 6px;
		font-size: 12.5px;
		color: var(--muted-foreground);
		text-decoration: none;
		border-radius: var(--radius-md);
	}

	.deck-all:hover {
		color: var(--foreground);
		background: color-mix(in oklab, var(--foreground) 7%, transparent);
	}

	.deck-all :global(svg) {
		inline-size: 14px;
		block-size: 14px;
	}

	/* The track ------------------------------------------------------------ */
	.deck-track {
		display: flex;
		overflow: auto hidden;
		overscroll-behavior-x: contain;
		scroll-snap-type: x mandatory;
		scrollbar-width: none;
	}

	.deck-track::-webkit-scrollbar {
		display: none;
	}

	.deck-slide {
		position: relative;
		display: grid;
		flex: 0 0 100%;
		grid-template-rows: auto 1fr;
		min-inline-size: 0;
		scroll-snap-align: center;
		scroll-snap-stop: always;
		view-timeline: --slide inline;
	}

	.deck-slide.is-active {
		z-index: 1;
	}

	.deck-cover {
		inline-size: min(74%, 440px);
		margin: 18px auto 0;
		perspective: 900px;
	}

	.deck:not(.has-many) .deck-cover {
		inline-size: auto;
		margin: 14px 16px 0;
	}

	.deck-cover > a {
		display: block;
		transform-style: preserve-3d;
		border-radius: var(--radius-xl);
		box-shadow: var(--elevation-lg);
		--cover-radius: var(--radius-xl);
	}

	/* Coverflow: a neighbour leans towards the middle and shows its near edge. Its angle, scale and
	   distance follow the scroll position. */
	@media (prefers-reduced-motion: no-preference) {
		@supports ((animation-timeline: view()) and (animation-range: entry)) {
			:global(:root:not([data-effects='reduced'])) .has-many .deck-cover {
				animation: deck-turn linear both;
				animation-timeline: --slide;
			}

			:global(:root:not([data-effects='reduced'])) .has-many .deck-text {
				animation: deck-text linear both;
				animation-timeline: --slide;
			}
		}
	}

	@keyframes deck-turn {
		from {
			transform: translateX(-54%) perspective(900px) rotateY(-46deg) scale(0.86);
		}

		50% {
			transform: translateX(0) perspective(900px) rotateY(0deg) scale(1);
		}

		to {
			transform: translateX(54%) perspective(900px) rotateY(46deg) scale(0.86);
		}
	}

	@keyframes deck-text {
		from,
		25% {
			opacity: 0;
		}

		50% {
			opacity: 1;
		}

		75%,
		to {
			opacity: 0;
		}
	}

	/* The words ------------------------------------------------------------ */
	.deck-text {
		display: grid;
		grid-template-rows: auto auto 1fr auto;
		gap: 6px;
		padding: 16px 20px 14px;
	}

	.has-many .deck-text {
		padding-block-end: 54px;
	}

	.deck-site,
	.deck-by {
		display: flex;
		align-items: center;
		gap: 7px;
		min-inline-size: 0;
		font-size: 12.5px;
		color: var(--muted-foreground);
	}

	.deck-text h3 {
		font-size: 18px;
		font-weight: 600;
		line-height: 1.28;
		letter-spacing: -0.018em;
		text-wrap: balance;
	}

	.deck-text h3 a {
		color: var(--foreground);
		text-decoration: none;
		text-underline-offset: 3px;
	}

	.deck-text h3 a:hover {
		text-decoration: underline;
		text-decoration-thickness: 1px;
	}

	.deck-text blockquote,
	.deck-description {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 3;
		line-clamp: 3;
		align-self: start;
		margin: 0;
		font-size: 14.5px;
		line-height: 1.5;
		text-wrap: pretty;
	}

	.deck-description {
		color: var(--muted-foreground);
	}

	.deck-by {
		margin-block-start: 4px;
	}

	.deck-by time {
		font-variant-numeric: tabular-nums;
	}

	.deck-comments {
		display: inline-flex;
		align-items: center;
		gap: 5px;
		margin-inline-start: auto;
		padding: 3px 6px;
		color: inherit;
		text-decoration: none;
		border-radius: var(--radius-md);
	}

	.deck-comments:hover {
		color: var(--foreground);
		background: color-mix(in oklab, var(--foreground) 7%, transparent);
	}

	.deck-comments :global(svg) {
		inline-size: 15px;
		block-size: 15px;
	}

	/* The controls come before the track in the document and stand under the words. */
	.deck-controls {
		position: absolute;
		inset-block-end: 10px;
		inset-inline: 12px;
		z-index: 2;
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.deck-step {
		display: grid;
		place-items: center;
		inline-size: 32px;
		block-size: 32px;
		padding: 0;
		color: var(--foreground);
		background: var(--card);
		border: 1px solid var(--tint-line);
		border-radius: 50%;
		cursor: pointer;
		transition:
			opacity var(--dur-fast) var(--ease),
			scale var(--dur-press) var(--ease);
	}

	.deck-step:active {
		scale: 0.94;
	}

	.deck-step[aria-disabled='true'] {
		opacity: 0.4;
		cursor: default;
		scale: none;
	}

	.deck-step :global(svg) {
		inline-size: 17px;
		block-size: 17px;
	}

	.deck-markers {
		display: flex;
	}

	.deck-marker {
		display: grid;
		place-items: center;
		inline-size: 24px;
		block-size: 32px;
		padding: 0;
		background: none;
		border: 0;
		cursor: pointer;
	}

	.deck-marker span {
		inline-size: 7px;
		block-size: 7px;
		background: color-mix(in oklab, var(--foreground) 28%, transparent);
		border-radius: 4px;
		transition:
			inline-size var(--dur-base) var(--ease),
			background-color var(--dur-base) var(--ease);
	}

	.deck-marker[aria-current='true'] span {
		inline-size: 18px;
		background: var(--tint-mark);
	}

	@media (pointer: coarse) {
		.deck-step {
			inline-size: 44px;
			block-size: 44px;
		}

		.deck-marker {
			block-size: 44px;
		}

		.has-many .deck-text {
			padding-block-end: 64px;
		}
	}

	@media (forced-colors: active) {
		.deck-marker span {
			background: GrayText;
		}

		.deck-marker[aria-current='true'] span {
			background: Highlight;
		}
	}

	/* First load only: the neighbours slide out from behind the front cover. */
	@media (prefers-reduced-motion: no-preference) {
		:global(:root:not([data-entered], [data-effects='reduced']))
			.deck-slide:nth-child(2)
			.deck-fan {
			animation: deck-fan 620ms var(--ease-out) 80ms backwards;
		}
	}

	@keyframes deck-fan {
		from {
			opacity: 0;
			transform: translateX(-24%);
		}
	}
</style>
