<!--
	Effect level switch (docs/designs/izgah-ui-v5.md §7). The choice is stored in the izgah_effects
	cookie by /settings?/setEffects and applied at once to <html data-effects>. The pictures show what
	changes: a card that stands off the page, or one that lies flat on it.
-->
<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { page } from '$app/state';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import type { EffectLevel } from '#lib/types/appearance.ts';
	import ChoiceCard from './ChoiceCard.svelte';

	interface Props {
		effects: EffectLevel;
	}

	let { effects }: Props = $props();

	let value = $derived(effects);
	const returnTo = $derived(`${page.url.pathname}${page.url.search}`);

	const options: [EffectLevel, string, string][] = [
		['full', t('effects.full'), t('effects.fullHint')],
		['reduced', t('effects.reduced'), t('effects.reducedHint')]
	];

	const handleEnhance: SubmitFunction = ({ formData }) => {
		value = formData.get('effects') === 'reduced' ? 'reduced' : 'full';
		document.documentElement.dataset.effects = value;
		return async ({ result, update }) => {
			if (result.type !== 'success') {
				toasts.push(t('effects.saveFailed'), { tone: 'error' });
				await update({ navigate: false });
			}
		};
	};
</script>

<form method="POST" action="/settings?/setEffects" use:enhance={handleEnhance}>
	<fieldset>
		<legend class="sr-only">{t('effects.legend')}</legend>
		{#each options as [option, label, hint] (option)}
			<ChoiceCard
				name="effects"
				value={option}
				{label}
				{hint}
				checked={value === option}
				onchange={(event) => event.currentTarget.form?.requestSubmit()}
			>
				<span class="stage" class:is-full={option === 'full'} aria-hidden="true">
					<span class="cini" data-motif="star"></span>
				</span>
			</ChoiceCard>
		{/each}
	</fieldset>
	<input type="hidden" name="returnTo" value={returnTo} />
</form>

<style>
	fieldset {
		display: grid;
		grid-template-columns: repeat(auto-fit, minmax(min(100%, 13rem), 1fr));
		gap: 10px;
		min-inline-size: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}

	.stage {
		display: grid;
		place-items: center;
		block-size: 92px;
		background: var(--muted);
		perspective: 420px;
	}

	.cini {
		--tint: var(--avatar-6);
		--cini-size: 28px;
		inline-size: 92px;
		block-size: 56px;
		border-radius: 9px;
	}

	.is-full .cini {
		transform: rotateX(16deg) rotateY(-20deg);
		box-shadow: var(--elevation-lg);
	}
</style>
