<!--
  The week's most discussed and liked links (izgah-ui-v6.md §18.2). Rows glide to their new rank when
  the order changes.

  Leader row and rank motion adapted from xevrion/ui-lab src/lab/components/leaderboard.tsx (MIT, © 2026
  Yash Bavadiya); found via https://21st.dev/@xevrion/components/xevrion-leaderboard
-->
<script lang="ts">
	import { flip } from 'svelte/animate';
	import Heart from '@lucide/svelte/icons/heart';
	import MessageCircle from '@lucide/svelte/icons/message-circle';
	import LinkCover from '#lib/components/media/LinkCover.svelte';
	import { linkTint } from '#lib/feed/tint.ts';
	import { linkTitle } from '#lib/format/title.ts';
	import { t } from '#lib/i18n/index.ts';
	import { duration, easeOut } from '#lib/motion/index.ts';
	import { glide } from '#lib/motion/pointer.ts';
	import type { PopularLink } from '#lib/types/summary.ts';

	let { links }: { links: PopularLink[] } = $props();
</script>

<div class="side-card">
	<h2>{t('home.popular')}</h2>
	<div class="glide-list" {@attach glide('.popular-row')}>
		<span class="glide-highlight" data-glide-highlight aria-hidden="true"></span>
		<ol role="list">
			{#each links as { resource, weekLikes, weekComments }, index (resource.id)}
				<li
					class="popular-row glide-row"
					class:is-leader={index === 0}
					id="popular-{resource.id}"
					data-resource-id={resource.id}
					style:--tint={linkTint(resource)}
					animate:flip={{ duration: duration(420), easing: easeOut }}
				>
					<span class="popular-rank" aria-hidden="true">{index + 1}</span>
					<div data-link-cover>
						<LinkCover
							{resource}
							small={index > 0}
							ratio={index === 0 ? '1200 / 630' : '16 / 10'}
							sizes={index === 0 ? '280px' : '64px'}
						/>
					</div>
					<div class="popular-text">
						<a href="/resources/{resource.id}" class="stretched" data-link-title>
							{linkTitle(resource)}
						</a>
						<p>
							{#if weekComments > 0}
								<span>
									<MessageCircle aria-hidden="true" />{weekComments}
									<span class="sr-only">{t('home.commentsThisWeek')}</span>
								</span>
							{/if}
							{#if weekLikes > 0}
								<span>
									<Heart aria-hidden="true" />{weekLikes}
									<span class="sr-only">{t('home.likesThisWeek')}</span>
								</span>
							{/if}
						</p>
					</div>
				</li>
			{/each}
		</ol>
	</div>
</div>

<style>
	.popular-row {
		position: relative;
		display: grid;
		grid-template-columns: 14px 60px minmax(0, 1fr);
		align-items: center;
		gap: 10px;
		padding: 7px 8px;
	}

	.popular-row.is-leader {
		grid-template-columns: minmax(0, 1fr);
		gap: 9px;
		padding: 8px;
		--plate: 56px;
		--cover-radius: 8px;
	}

	.popular-rank {
		font-size: 12.5px;
		font-weight: 600;
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
		text-align: center;
	}

	.is-leader .popular-rank {
		position: absolute;
		inset: 16px auto auto 16px;
		z-index: 1;
		display: grid;
		place-items: center;
		min-inline-size: 24px;
		block-size: 24px;
		color: var(--foreground);
		background: var(--card);
		border-radius: 7px;
	}

	.popular-text a {
		display: -webkit-box;
		overflow: hidden;
		-webkit-box-orient: vertical;
		-webkit-line-clamp: 2;
		line-clamp: 2;
		font-size: 13px;
		font-weight: 500;
		line-height: 1.35;
		color: var(--foreground);
		text-decoration: none;
	}

	.is-leader .popular-text {
		padding-inline: 2px;
	}

	.is-leader .popular-text a {
		font-size: 14.5px;
		font-weight: 600;
		letter-spacing: -0.01em;
	}

	.popular-text p {
		display: flex;
		gap: 10px;
		margin-block-start: 3px;
		font-size: 12px;
		font-variant-numeric: tabular-nums;
		color: var(--muted-foreground);
	}

	.popular-text p > span {
		display: inline-flex;
		align-items: center;
		gap: 4px;
	}

	.popular-text p :global(svg) {
		inline-size: 12px;
		block-size: 12px;
	}

	/* In the sideways row the leader is a row like the others and the list ends after three. */
	@container feed (width < 940px) {
		.popular-row.is-leader {
			grid-template-columns: 14px 60px minmax(0, 1fr);
			gap: 10px;
			padding: 7px 8px;
			--plate: 24px;
			--cini-size: 28px;
			--cover-radius: 6px;
		}

		.is-leader .popular-rank {
			position: static;
			display: block;
			min-inline-size: 0;
			block-size: auto;
			color: var(--muted-foreground);
			background: none;
		}

		.is-leader .popular-text {
			padding-inline: 0;
		}

		.is-leader .popular-text a {
			font-size: 13px;
			font-weight: 500;
			letter-spacing: 0;
		}

		.is-leader :global(:is(.cover-play, .cover-length)) {
			display: none;
		}

		.popular-row:nth-child(n + 4) {
			display: none;
		}
	}
</style>
