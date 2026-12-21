<!--
  Empty state (izgah-ui-v5.md §5.5, izgah-ui-v6.md §2): a large glyph on a muted tile, one sentence
  and at most one action. The one empty state of the app, composed from the shadcn-svelte Empty
  parts beside it.
-->
<script lang="ts">
	import type { LucideIcon } from '@lucide/svelte';
	import type { Snippet } from 'svelte';
	import type { HTMLAttributes } from 'svelte/elements';
	import { cn } from '#lib/utils.ts';
	import Content from './empty-content.svelte';
	import Description from './empty-description.svelte';
	import Header from './empty-header.svelte';
	import Media from './empty-media.svelte';
	import Root from './empty.svelte';

	interface Props extends Omit<HTMLAttributes<HTMLDivElement>, 'title'> {
		icon: LucideIcon;
		/** The one sentence. */
		title?: string;
		/** Sets the title as a heading of this level; a paragraph by default. */
		headingLevel?: 2 | 3;
		/** A second, quieter line: why it is empty or what to do. */
		description?: string;
		/** `sm` sits in a panel, popover or thread; `default` stands alone in a page. */
		size?: 'default' | 'sm';
		/** Drops the dashed frame, for an empty state inside a card. */
		inset?: boolean;
		action?: Snippet;
		/** Extra content between the text and the action, such as search tips. */
		children?: Snippet;
	}

	let {
		icon: Icon,
		title,
		headingLevel,
		description,
		size = 'default',
		inset = false,
		action,
		children,
		class: className,
		...rest
	}: Props = $props();

	const small = $derived(size === 'sm');
</script>

<Root
	class={cn(
		'empty-state gap-0',
		small ? 'p-5' : 'p-8',
		!inset && 'border border-dashed border-border',
		className
	)}
	data-size={size}
	{...rest}
>
	<Header class="gap-1.5">
		<Media
			variant="icon"
			class={cn(
				'empty-glyph mb-3 text-muted-foreground forced-colors:outline forced-colors:outline-1',
				small
					? 'size-9 rounded-[10px] [&_svg:not([class*=size-])]:size-[1.125rem]'
					: 'size-12 rounded-xl [&_svg:not([class*=size-])]:size-6'
			)}
		>
			<Icon aria-hidden="true" strokeWidth={1.75} />
		</Media>
		{#if title}
			<svelte:element
				this={headingLevel ? `h${headingLevel}` : 'p'}
				class={cn('font-semibold text-balance text-foreground', small ? 'text-small' : 'text-body')}
			>
				{title}
			</svelte:element>
		{/if}
		{#if description}
			<Description class={cn('text-pretty', small ? 'text-meta' : 'text-small')}>
				{description}
			</Description>
		{/if}
	</Header>
	{#if children}
		<div class="mt-4 w-full max-w-sm text-start">{@render children()}</div>
	{/if}
	{#if action}
		<Content class="mt-4 flex-row flex-wrap justify-center gap-2">{@render action()}</Content>
	{/if}
</Root>
