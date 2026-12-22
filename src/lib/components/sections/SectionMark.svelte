<!--
  A section's mark (izgah-ui-v6.md §3.3): its icon on a small chip in its tone, or a dot in the tone
  when it has no icon. Decorative; the section's name is always next to it.
-->
<script lang="ts">
	import { sectionTone } from '#lib/format/avatar.ts';
	import sprite from '#lib/sections/icons.svg?url&no-inline';
	import { isSectionIcon } from '#lib/sections/icons.ts';
	import { cn } from '#lib/utils.ts';

	interface Props {
		section: { id: string; tone?: number | null; icon?: string | null };
		/** Side of the chip in CSS pixels. */
		size?: 16 | 20 | 24 | 32 | 48;
		class?: string;
	}

	let { section, size = 20, class: className }: Props = $props();
</script>

<span
	class={cn('section-mark', className)}
	style="--mark-tone: var(--avatar-{sectionTone(section)}); --mark-size: {size}px"
	aria-hidden="true"
>
	{#if isSectionIcon(section.icon)}
		<svg viewBox="0 0 24 24"><use href="{sprite}#{section.icon}" /></svg>
	{:else}
		<span class="section-dot"></span>
	{/if}
</span>

<style>
	.section-mark {
		display: grid;
		flex: none;
		place-items: center;
		inline-size: var(--mark-size);
		block-size: var(--mark-size);
	}

	.section-mark:has(svg) {
		color: var(--avatar-foreground);
		background: var(--mark-tone);
		border-radius: calc(var(--mark-size) * 0.3);
	}

	svg {
		inline-size: 62%;
		block-size: 62%;
		fill: none;
		stroke: currentColor;
		stroke-width: 2.25;
		stroke-linecap: round;
		stroke-linejoin: round;
	}

	.section-dot {
		inline-size: 8px;
		block-size: 8px;
		background: var(--mark-tone);
		border-radius: 50%;
	}

	@media (forced-colors: active) {
		.section-mark:has(svg) {
			color: CanvasText;
			background: Canvas;
		}

		.section-dot {
			background: CanvasText;
		}
	}
</style>
