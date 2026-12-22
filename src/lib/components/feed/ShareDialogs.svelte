<!--
  The edit and delete dialogs of a share. Most visits never open one, so `PostCard` loads this file
  when its menu opens (izgah-ui-v6.md §11).
-->
<script lang="ts">
	import { untrack } from 'svelte';
	import DialogHeader from '#lib/components/platform/DialogHeader.svelte';
	import { t } from '#lib/i18n/index.ts';
	import { restoreShare } from '#lib/client/restore-share.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { goto, invalidate, invalidateAll } from '$app/navigation';
	import Dialog from '#lib/components/platform/Dialog.svelte';
	import type { SectionListItem } from '#lib/server/sections/service.ts';
	import type { ContentType } from '#lib/types/domain.ts';
	import type { FeedShareItem } from '#lib/types/feed.ts';

	interface Props {
		/** Which dialog is open. */
		open: 'edit' | 'delete' | null;
		item: FeedShareItem;
		sections: SectionListItem[];
		isOwner: boolean;
		isAdmin: boolean;
		actionBase: string;
		returnTo: string;
		/** Called after a successful delete so pages can drop the card from locally appended pages. */
		onDeleted?: (shareId: string) => void;
	}

	let {
		open = $bindable(),
		item,
		sections,
		isOwner,
		isAdmin,
		actionBase,
		returnTo,
		onDeleted
	}: Props = $props();

	const closed = (isOpen: boolean) => {
		if (!isOpen) open = null;
	};

	// Feed pages depend on app:feed and /search on app:search, so an edit or delete refreshes the
	// list it happened in without re-running searches on every feed refresh (C2).
	function refreshLists(): Promise<unknown> {
		return Promise.all([invalidate('app:feed'), invalidate('app:search')]);
	}

	let editNote = $state('');
	let editSectionIds = $state<string[]>([]);
	let editContentType = $state<ContentType>('web');
	let editSilentMode = $state(false);
	let editSubmitting = $state(false);
	let editErrorMessage = $state<string | null>(null);
	let editFieldErrors = $state<Record<string, string[]>>({});

	let deleteSubmitting = $state(false);
	let deleteErrorMessage = $state<string | null>(null);

	const editTitleId = $derived(`share-edit-title-${item.id}`);
	const deleteTitleId = $derived(`share-delete-title-${item.id}`);
	const editNoteId = $derived(`share-edit-note-${item.id}`);
	const editTypeId = $derived(`share-edit-type-${item.id}`);

	const initialSectionIds = $derived(item.sections.map((section) => section.id));
	const initialSilentMode = $derived(!item.isFeedVisible);

	function sameIdSet(a: string[], b: string[]): boolean {
		if (a.length !== b.length) {
			return false;
		}
		const left = [...a].sort();
		const right = [...b].sort();
		return left.every((val, index) => val === right[index]);
	}

	const editDirty = $derived(
		(isOwner && editNote !== (item.note ?? '')) ||
			!sameIdSet(editSectionIds, initialSectionIds) ||
			editContentType !== item.resource.contentType ||
			(isAdmin && editSilentMode !== initialSilentMode)
	);

	function syncEditFormFromItem(): void {
		editNote = item.note ?? '';
		editSectionIds = [...initialSectionIds];
		editContentType = item.resource.contentType;
		editSilentMode = initialSilentMode;
		editSubmitting = false;
		editErrorMessage = null;
		editFieldErrors = {};
	}

	// Every opening starts from the share as it is now.
	$effect.pre(() => {
		if (open === 'edit') {
			untrack(syncEditFormFromItem);
		} else if (open === 'delete') {
			deleteSubmitting = false;
			deleteErrorMessage = null;
		}
	});

	function toggleEditSection(sectionId: string, checked: boolean): void {
		if (checked) {
			if (!editSectionIds.includes(sectionId)) {
				editSectionIds = [...editSectionIds, sectionId];
			}
		} else {
			editSectionIds = editSectionIds.filter((id) => id !== sectionId);
		}
	}

	const handleEditEnhance: SubmitFunction = ({ cancel }) => {
		editErrorMessage = null;
		editFieldErrors = {};

		if (isAdmin && editSilentMode && editSectionIds.length === 0) {
			editErrorMessage = t('share.silentNeedsSection');
			editFieldErrors = { sectionIds: [t('share.silentNeedsSection')] };
			cancel();
			return;
		}

		editSubmitting = true;

		return async ({ result }) => {
			editSubmitting = false;

			if (result.type === 'failure') {
				const data = result.data as
					| {
							errorMessage?: string;
							fieldErrors?: Record<string, string[]>;
					  }
					| undefined;
				editErrorMessage = data?.errorMessage ?? t('share.updateFailed');
				editFieldErrors = data?.fieldErrors ?? {};
				return;
			}

			if (result.type === 'error') {
				editErrorMessage = t('share.updateUnexpected');
				return;
			}

			if (result.type === 'redirect') {
				open = null;
				await goto(result.location, { refreshAll: true });
				return;
			}

			if (result.type === 'success') {
				open = null;
				await refreshLists();
			}
		};
	};

	const handleDeleteEnhance: SubmitFunction = () => {
		deleteErrorMessage = null;
		deleteSubmitting = true;

		return async ({ result }) => {
			deleteSubmitting = false;

			if (result.type === 'failure') {
				const data = result.data as { errorMessage?: string } | undefined;
				deleteErrorMessage = data?.errorMessage ?? t('share.deleteFailed');
				return;
			}

			if (result.type === 'error') {
				deleteErrorMessage = t('share.deleteUnexpected');
				return;
			}

			if (result.type === 'redirect') {
				open = null;
				offerUndo(item.id);
				await goto(result.location, { refreshAll: true });
				return;
			}

			if (result.type === 'success') {
				open = null;
				onDeleted?.(item.id);
				offerUndo(item.id);
				await refreshLists();
			}
		};
	};

	/** "Share deleted · Undo" for 30 seconds' worth of regret (izgah-ui-v5.md §10.3). */
	function offerUndo(shareId: string) {
		toasts.push(t('share.deletedToast'), {
			tone: 'success',
			action: {
				label: t('share.restore'),
				onClick: async () => {
					const outcome = await restoreShare(shareId);
					if (outcome.ok) {
						toasts.push(t('share.restored'), { tone: 'success' });
						await invalidateAll();
					} else {
						toasts.push(outcome.message, { tone: 'error' });
					}
				}
			}
		});
	}
</script>

<Dialog
	bind:open={() => open === 'edit', closed}
	id="edit-share-dialog-{item.id}"
	titleId={editTitleId}
	dirty={editDirty}
	guardUnsaved={true}
	closedby="closerequest"
	onDiscard={syncEditFormFromItem}
>
	{#snippet children({ requestClose })}
		<DialogHeader
			titleId={editTitleId}
			title={t('share.editTitle')}
			level={3}
			closeLabel={t('share.closeEdit')}
			onclose={() => requestClose('cancel')}
		/>

		{#if editErrorMessage}
			<div class="panel-error" role="alert">{editErrorMessage}</div>
		{/if}

		<form
			method="POST"
			action="{actionBase}?/updateShare"
			use:enhance={handleEditEnhance}
			class="panel-form"
		>
			<input type="hidden" name="shareId" value={item.id} />
			<input type="hidden" name="returnTo" value={returnTo} />
			<input type="hidden" name="previousContentType" value={item.resource.contentType} />

			{#if isOwner}
				<div class="field">
					<label for="{editNoteId}-modal" class="field-label">{t('share.note')}</label>
					<textarea
						id="{editNoteId}-modal"
						name="note"
						rows="3"
						maxlength="1000"
						value={editNote}
						oninput={(e) => {
							editNote = e.currentTarget.value;
						}}
						aria-invalid={Boolean(editFieldErrors.note?.length) || undefined}
						class="textarea textarea-input"></textarea>
					{#if editFieldErrors.note?.length}
						<p class="field-error">{editFieldErrors.note[0]}</p>
					{/if}
				</div>
			{:else if item.note}
				<p class="readonly-note">{t('share.readonlyNote', { note: item.note })}</p>
			{/if}

			<fieldset class="sections-fieldset">
				<legend class="field-label">
					{t('share.sections')}
					{isAdmin && editSilentMode ? t('share.sectionsRequired') : ''}
				</legend>
				{#if sections.length === 0}
					<p class="field-hint">{t('share.noSections')}</p>
				{:else}
					<div class="sections-grid">
						{#each sections as section (section.id)}
							<label class="checkbox-row">
								<input
									type="checkbox"
									name="sectionIds"
									value={section.id}
									checked={editSectionIds.includes(section.id)}
									onchange={(e) => toggleEditSection(section.id, e.currentTarget.checked)}
								/>
								<span>{section.name}</span>
							</label>
						{/each}
					</div>
				{/if}
				{#if editFieldErrors.sectionIds?.length}
					<p class="field-error">{editFieldErrors.sectionIds[0]}</p>
				{/if}
			</fieldset>

			<div class="field">
				<label for="{editTypeId}-modal" class="field-label">{t('share.contentType')}</label>
				<select
					id="{editTypeId}-modal"
					name="contentType"
					value={editContentType}
					onchange={(e) => {
						editContentType = e.currentTarget.value as ContentType;
					}}
					class="select"
				>
					<option value="article">{t('contentType.article')}</option>
					<option value="video">{t('contentType.video')}</option>
					<option value="repo">{t('contentType.repo')}</option>
					<option value="social">{t('contentType.social')}</option>
					<option value="web">{t('contentType.web')}</option>
				</select>
				{#if editFieldErrors.contentType?.length}
					<p class="field-error">{editFieldErrors.contentType[0]}</p>
				{/if}
			</div>

			{#if isAdmin}
				<label class="checkbox-row silent-checkbox">
					<input
						type="checkbox"
						name="silentMode"
						value="true"
						checked={editSilentMode}
						onchange={(e) => {
							editSilentMode = e.currentTarget.checked;
						}}
					/>
					<span>{t('share.silentOption')}</span>
				</label>
			{/if}

			<div class="panel-actions">
				<button type="button" class="btn btn-outline" onclick={() => requestClose('cancel')}>
					{t('common.cancel')}
				</button>
				<button type="submit" class="btn btn-primary" disabled={editSubmitting}>
					{editSubmitting ? t('common.saving') : t('share.saveChanges')}
				</button>
			</div>
		</form>
	{/snippet}
</Dialog>

<Dialog
	bind:open={() => open === 'delete', closed}
	id="delete-share-dialog-{item.id}"
	titleId={deleteTitleId}
	closedby="closerequest"
>
	{#snippet children({ closeNow })}
		<h3 id={deleteTitleId} class="dialog-title">{t('share.deleteTitle')}</h3>
		{#if deleteErrorMessage}
			<div class="panel-error" role="alert">{deleteErrorMessage}</div>
		{/if}
		<p class="delete-confirm-text">
			{t('share.deleteConfirm', { title: item.resource.title || item.rawUrl })}
		</p>
		<div class="panel-actions">
			<!-- svelte-ignore a11y_autofocus -->
			<button type="button" class="btn btn-outline" autofocus onclick={() => closeNow('cancel')}>
				{t('common.cancel')}
			</button>

			<form method="POST" action="{actionBase}?/deleteShare" use:enhance={handleDeleteEnhance}>
				<input type="hidden" name="shareId" value={item.id} />
				<input type="hidden" name="returnTo" value={returnTo} />
				<button type="submit" class="btn btn-danger" disabled={deleteSubmitting}>
					{deleteSubmitting ? t('common.deleting') : t('share.deleteTitle')}
				</button>
			</form>
		</div>
	{/snippet}
</Dialog>

<style>
	.dialog-title {
		margin: 0 0 var(--space-3);
		font-size: 1.0625rem;
		font-weight: 600;
		letter-spacing: -0.02em;
		color: var(--foreground);
	}

	.panel-error {
		margin-block-end: var(--space-3);
		padding: var(--space-3) var(--space-4);
		border: 1px solid color-mix(in oklab, var(--destructive) 35%, transparent);
		border-radius: var(--radius-md);
		background: color-mix(in oklab, var(--destructive) 10%, transparent);
		color: var(--destructive);
		font-size: 13px;
	}

	.panel-form {
		display: grid;
		gap: var(--space-4);
	}

	.textarea-input {
		min-block-size: 4.5rem;
		max-block-size: 14rem;
		block-size: auto;
		field-sizing: content;
	}

	.readonly-note {
		margin: 0;
		padding: var(--space-2) var(--space-3);
		border: 1px solid var(--hairline);
		border-radius: var(--radius-md);
		background: var(--muted);
		font-size: 13px;
		color: var(--muted-foreground);
	}

	.sections-fieldset {
		margin: 0;
		padding: 0;
		border: 0;
	}

	.sections-grid {
		display: grid;
		grid-template-columns: repeat(auto-fill, minmax(10rem, 1fr));
		gap: 0 var(--space-4);
		margin-block-start: var(--space-1);
	}

	.checkbox-row {
		display: flex;
		align-items: center;
		gap: var(--space-2);
		min-block-size: 34px;
		font-size: 13px;
		color: var(--foreground);
		cursor: pointer;
	}

	.sections-grid .checkbox-row:has(input:checked) {
		font-weight: 600;
	}

	.checkbox-row input[type='checkbox'] {
		inline-size: 1rem;
		block-size: 1rem;
		flex-shrink: 0;
	}

	.silent-checkbox {
		padding: var(--space-2) 0 0;
		border-block-start: 1px solid var(--hairline);
	}

	.delete-confirm-text {
		margin: 0 0 var(--space-4);
		font-size: 14px;
		color: var(--muted-foreground);
	}

	.panel-actions {
		display: flex;
		flex-wrap: wrap;
		justify-content: flex-end;
		gap: var(--space-2);
	}

	@media (pointer: coarse) {
		.checkbox-row {
			min-block-size: 44px;
		}
	}
</style>
