<!--
  The keyboard shortcuts; pressing one lights its row, so the sheet can be tried out.

  The lit row adapted from xevrion/ui-lab src/lab/components/shortcut-sheet.tsx (MIT, © 2026 Yash
  Bavadiya); found via https://21st.dev/@xevrion/components/xevrion-shortcut-sheet
-->
<script lang="ts">
	import DialogHeader from '#lib/components/platform/DialogHeader.svelte';
	import { t } from '#lib/i18n/index.ts';
	import Dialog from '#lib/components/platform/Dialog.svelte';
	import type { ShortcutPreference } from '#lib/client/shortcuts.svelte.ts';

	interface Props {
		open?: boolean;
		preference: ShortcutPreference;
		/** The current page lists posts, so the post shortcuts apply. */
		hasPosts: boolean;
	}

	let { open = $bindable(false), preference, hasPosts }: Props = $props();

	const titleId = 'keyboard-help-title';

	/** The key just pressed: its row lights up, so the sheet can be tried out while it is open. */
	let pressed = $state<string | null>(null);
	let released: ReturnType<typeof setTimeout> | undefined;

	$effect(() => {
		if (!open) return;
		const onKeydown = (event: KeyboardEvent) => {
			const command = event.metaKey || event.ctrlKey;
			const key = event.key === ' ' ? t('help.spaceKey') : event.key;
			pressed =
				command && key.toLowerCase() === 'k' ? 'Ctrl+K' : command || event.altKey ? null : key;
			clearTimeout(released);
			released = setTimeout(() => (pressed = null), 900);
		};
		window.addEventListener('keydown', onKeydown);
		return () => {
			window.removeEventListener('keydown', onKeydown);
			clearTimeout(released);
			pressed = null;
		};
	});

	const alwaysRows = [{ keys: ['⌘K', 'Ctrl+K'], action: t('help.openPalette') }];

	const postRows = [
		{ keys: ['j', 'k'], action: t('help.nextPrev') },
		{ keys: ['o', 'Enter'], action: t('help.openLink') },
		{ keys: [t('help.spaceKey')], action: t('help.peek') },
		{ keys: ['l'], action: t('help.like') },
		{ keys: ['c'], action: t('help.comments') }
	];
	const globalRows = [
		{ keys: ['/'], action: t('help.search') },
		{ keys: ['n'], action: t('help.share') },
		{ keys: ['?'], action: t('help.thisDialog') }
	];
	const singleKeyRows = $derived(hasPosts ? [...postRows, ...globalRows] : globalRows);
</script>

<Dialog bind:open id="keyboard-help-dialog" {titleId} closedby="any">
	{#snippet children({ requestClose })}
		<div class="help">
			<DialogHeader
				class="mb-0"
				{titleId}
				title={t('help.title')}
				onclose={() => requestClose('cancel')}
			/>

			<table class="keys">
				<caption class="visually-hidden">{t('help.alwaysCaption')}</caption>
				<thead class="visually-hidden">
					<tr>
						<th scope="col">{t('help.key')}</th>
						<th scope="col">{t('help.action')}</th>
					</tr>
				</thead>
				<tbody>
					{#each alwaysRows as row (row.action)}
						<tr class:is-pressed={pressed !== null && row.keys.includes(pressed)}>
							<td class="key-cell">
								{#each row.keys as key, index (key)}
									{#if index > 0}<span class="sep">/</span>{/if}<kbd class="kbd">{key}</kbd>
								{/each}
							</td>
							<td>{row.action}</td>
						</tr>
					{/each}
				</tbody>
			</table>

			<div class="single-key-block">
				<label class="switch-row">
					<input
						type="checkbox"
						checked={preference.enabled}
						onchange={(event) => preference.set(event.currentTarget.checked)}
					/>
					<span>{t('help.singleKey')}</span>
				</label>
				<p class="field-hint">{t('help.singleKeyHint')}</p>
			</div>

			<table class="keys" class:is-off={!preference.enabled}>
				<caption class="visually-hidden">{t('help.singleKeyCaption')}</caption>
				<thead class="visually-hidden">
					<tr>
						<th scope="col">{t('help.key')}</th>
						<th scope="col">{t('help.action')}</th>
					</tr>
				</thead>
				<tbody>
					{#each singleKeyRows as row (row.action)}
						<tr class:is-pressed={pressed !== null && row.keys.includes(pressed)}>
							<td class="key-cell">
								{#each row.keys as key, index (key)}
									{#if index > 0}<span class="sep">/</span>{/if}<kbd class="kbd">{key}</kbd>
								{/each}
							</td>
							<td>{row.action}</td>
						</tr>
					{/each}
				</tbody>
			</table>

			<p class="field-hint">{t('help.footer')}</p>
		</div>
	{/snippet}
</Dialog>

<style>
	.help {
		display: grid;
		gap: var(--space-4);
	}

	.single-key-block {
		display: grid;
		gap: var(--space-2);
	}

	.switch-row {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-block-size: 40px;
		font: var(--type-ui);
		color: var(--foreground);
		cursor: pointer;
	}

	.switch-row input {
		inline-size: 16px;
		block-size: 16px;
	}

	.keys {
		inline-size: 100%;
		border-collapse: collapse;
		font: var(--type-ui);
		color: var(--foreground);
	}

	.keys.is-off {
		color: var(--muted-foreground);
	}

	.keys td {
		padding: var(--space-2) var(--space-1);
		vertical-align: middle;
		border-block-end: 1px solid var(--border);
	}

	/* The answer to a key press, at once; it fades when the key has been read. */
	.keys tr {
		transition: background-color 300ms var(--ease);
	}

	.keys tr.is-pressed {
		background: color-mix(in oklab, var(--primary) 12%, transparent);
		transition-duration: 0ms;
	}

	.keys tbody tr:last-child td {
		border-block-end: 0;
	}

	.key-cell {
		inline-size: 9.5rem;
		white-space: nowrap;
	}

	.help :global(.kbd) {
		min-inline-size: 1.75em;
		padding: 0 6px;
	}

	.sep {
		padding-inline: var(--space-1);
		color: var(--muted-foreground);
	}

	@media (pointer: coarse) {
		.switch-row {
			min-block-size: 44px;
		}
	}
</style>
