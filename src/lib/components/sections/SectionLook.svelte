<!--
  Colour and icon of a section (izgah-ui-v6.md §3.3, §8): two radio groups with a live preview. The
  automatic colour comes from the section's id, so a new section shows it once it is saved.
-->
<script lang="ts">
	import SectionMark from '#lib/components/sections/SectionMark.svelte';
	import { AVATAR_TONES } from '#lib/format/avatar.ts';
	import { t, type MessageKey } from '#lib/i18n/index.ts';
	import { SECTION_ICONS } from '#lib/sections/icons.ts';

	interface Props {
		/** The section being edited; a new one has none yet. */
		sectionId?: string;
		name: string;
		/** '' is the automatic colour. */
		tone: string;
		/** '' is no icon. */
		icon: string;
	}

	let { sectionId = '', name, tone = $bindable(), icon = $bindable() }: Props = $props();

	const group = $props.id();
	const tones = ['', ...Array.from({ length: AVATAR_TONES }, (_, index) => String(index + 1))];
	const toneOf = (value: string) => (value ? Number(value) : null);
	const preview = $derived({ id: sectionId, tone: toneOf(tone), icon: icon || null });
</script>

<div class="look">
	<p class="look-preview" aria-hidden="true">
		<SectionMark section={preview} size={32} />
		<span>{name.trim() || t('sectionsAdmin.namePlaceholder')}</span>
	</p>

	<fieldset>
		<legend>{t('sectionsAdmin.tone')}</legend>
		<div class="look-options">
			{#each tones as value (value)}
				<label class="look-option" title={value ? undefined : t('sectionsAdmin.toneAuto')}>
					<input
						type="radio"
						name="tone"
						{value}
						bind:group={tone}
						aria-label={value
							? t('sectionsAdmin.toneNth', { number: value })
							: t('sectionsAdmin.toneAuto')}
						aria-describedby={value ? undefined : `${group}-auto`}
					/>
					{#if value}
						<span class="look-tone" style:background="var(--avatar-{value})"></span>
					{:else}
						<span class="look-auto" id="{group}-auto">{t('sectionsAdmin.toneAutoShort')}</span>
					{/if}
				</label>
			{/each}
		</div>
	</fieldset>

	<fieldset>
		<legend>{t('sectionsAdmin.icon')}</legend>
		<div class="look-options">
			<label class="look-option">
				<input
					type="radio"
					name="icon"
					value=""
					bind:group={icon}
					aria-label={t('sectionsAdmin.iconNone')}
				/>
				<SectionMark section={{ ...preview, icon: null }} size={24} />
			</label>
			{#each SECTION_ICONS as key (key)}
				{@const label = t(`sectionIcon.${key}` as MessageKey)}
				<label class="look-option" title={label}>
					<input type="radio" name="icon" value={key} bind:group={icon} aria-label={label} />
					<SectionMark section={{ ...preview, icon: key }} size={24} />
				</label>
			{/each}
		</div>
	</fieldset>
</div>

<style>
	.look {
		display: grid;
		gap: 14px;
	}

	.look-preview {
		display: flex;
		align-items: center;
		gap: 10px;
		padding: 10px 12px;
		font-size: 15px;
		font-weight: 600;
		letter-spacing: -0.01em;
		background: var(--muted);
		border-radius: var(--radius-lg);
	}

	fieldset {
		display: grid;
		gap: 6px;
		min-inline-size: 0;
		margin: 0;
		padding: 0;
		border: 0;
	}

	legend {
		padding: 0;
		font-size: 13px;
		font-weight: 500;
	}

	.look-options {
		display: flex;
		flex-wrap: wrap;
		gap: 4px;
	}

	.look-option {
		position: relative;
		display: grid;
		place-items: center;
		min-inline-size: 36px;
		block-size: 36px;
		border-radius: var(--radius-md);
		cursor: pointer;
	}

	/* The radio covers its option, so a touch or a screen reader's finger finds it there. */
	.look-option input {
		position: absolute;
		inset: 0;
		inline-size: 100%;
		block-size: 100%;
		margin: 0;
		opacity: 0;
		cursor: pointer;
	}

	.look-option:hover {
		background: color-mix(in oklab, var(--foreground) 7%, transparent);
	}

	.look-option:has(:checked) {
		box-shadow: inset 0 0 0 2px var(--foreground);
	}

	.look-option:has(:focus-visible) {
		outline: 2px solid var(--ring);
		outline-offset: 2px;
	}

	.look-tone {
		inline-size: 22px;
		block-size: 22px;
		border-radius: 7px;
		forced-color-adjust: none;
	}

	.look-auto {
		padding-inline: 10px;
		font-size: 13px;
	}

	@media (pointer: coarse) {
		.look-option {
			min-inline-size: 44px;
			block-size: 44px;
		}
	}

	@media (forced-colors: active) {
		.look-option:has(:checked) {
			outline: 2px solid Highlight;
		}
	}
</style>
