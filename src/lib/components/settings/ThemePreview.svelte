<!--
  A corner of the feed in one theme, drawn with the real tokens (izgah-ui-v6.md §8): `data-scheme`
  resolves every colour again for this subtree, so the picture follows the palettes by itself.
  Decorative; the option around it has the name.
-->
<script lang="ts">
	import type { Palette } from '#lib/types/appearance.ts';

	interface Props {
		scheme: 'light' | 'dark' | 'system';
		palette: Palette;
	}

	let { scheme, palette }: Props = $props();
</script>

{#snippet feed(shown: 'light' | 'dark')}
	<span
		class="feed"
		class:is-half={scheme === 'system' && shown === 'dark'}
		data-scheme={shown}
		data-v5-theme="jade"
		data-light-theme={palette.lightTheme}
		data-dark-theme={palette.darkTheme}
	>
		<span class="rail"><i class="mark"></i><i></i><i></i><i></i></span>
		<span class="mat tint-surface">
			<span class="cini" data-motif="petal"></span>
			<i class="title"></i>
			<i></i>
			<span class="foot"><i class="face"></i><i class="button"></i></span>
		</span>
	</span>
{/snippet}

<span class="preview" aria-hidden="true">
	{@render feed(scheme === 'dark' ? 'dark' : 'light')}
	{#if scheme === 'system'}{@render feed('dark')}{/if}
</span>

<style>
	.preview {
		position: relative;
		display: grid;
		aspect-ratio: 16 / 10;
		overflow: hidden;
		border-radius: inherit;
	}

	.feed {
		display: grid;
		grid-area: 1 / 1;
		grid-template-columns: 26% minmax(0, 1fr);
		min-block-size: 0;
		background: var(--background);
	}

	/* "System" shows both themes; the darker one takes the corner below the diagonal. */
	.is-half {
		clip-path: polygon(100% 0, 100% 100%, 0 100%);
	}

	i {
		display: block;
		block-size: 5px;
		background: color-mix(in oklab, var(--muted-foreground) 45%, transparent);
		border-radius: 3px;
	}

	.rail {
		display: grid;
		align-content: start;
		gap: 7px;
		padding: 10px 8px;
		background: var(--sidebar);
		border-inline-end: 1px solid var(--hairline);
	}

	.mark {
		inline-size: 10px;
		block-size: 10px;
		margin-block-end: 2px;
		background: var(--primary);
	}

	.mat {
		--tint: var(--avatar-1);
		display: grid;
		grid-template-rows: minmax(0, 1fr);
		align-content: start;
		gap: 5px;
		margin: 10px 10px -8px;
		padding: 5px 5px 12px;
		background: var(--tint-ground);
		border: 1px solid var(--tint-line);
		border-radius: 9px;
	}

	.cini {
		--cini-size: 18px;
		min-block-size: 0;
		border-radius: 5px;
	}

	.title {
		inline-size: 78%;
		background: var(--foreground);
	}

	.foot {
		display: flex;
		align-items: center;
		justify-content: space-between;
	}

	.face {
		inline-size: 11px;
		block-size: 11px;
		background: var(--avatar-3);
		border-radius: 50%;
	}

	.button {
		inline-size: 26px;
		block-size: 9px;
		background: var(--primary);
	}
</style>
