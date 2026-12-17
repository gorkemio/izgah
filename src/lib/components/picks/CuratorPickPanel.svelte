<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { formatWhen } from '#lib/format/date.ts';
	import { toasts } from '#lib/client/toast.svelte.ts';
	import { enhance, type SubmitFunction } from '$app/forms';
	import { goto, invalidate } from '$app/navigation';
	import { page } from '$app/state';
	import { tick, untrack } from 'svelte';
	import MemberAvatar from '#lib/components/member/MemberAvatar.svelte';
	import { buttonVariants } from '#lib/components/ui/button/index.ts';
	import { Textarea } from '#lib/components/ui/textarea/index.ts';
	import { MAX_CURATOR_NOTE_LENGTH, type CuratorPickSummary } from '#lib/types/picks.ts';
	import Award from '@lucide/svelte/icons/award';

	/**
	 * The curator pick on the resource page (docs/designs/izgah-curator-picks.md §2.4): the note
	 * for everyone, and for admins the form that adds, edits or removes the pick. `?pick=1` (the
	 * card menu's link) opens the form.
	 */
	interface Props {
		resourceId: string;
		pick: CuratorPickSummary | null;
		isAdmin: boolean;
	}

	let { resourceId, pick, isAdmin }: Props = $props();

	let editorOpen = $state(untrack(() => page.url.searchParams.get('pick') === '1'));
	let note = $state(untrack(() => pick?.note ?? ''));
	let submitting = $state(false);
	let errorMessage = $state<string | null>(null);
	let textareaEl = $state<HTMLTextAreaElement | null>(null);

	const noteLength = $derived(Array.from(note.trim()).length);
	const tooLong = $derived(noteLength > MAX_CURATOR_NOTE_LENGTH);
	const returnTo = $derived(`/resources/${resourceId}`);

	$effect(() => {
		if (editorOpen) {
			void tick().then(() => textareaEl?.focus());
		}
	});

	async function openEditor(): Promise<void> {
		note = pick?.note ?? '';
		errorMessage = null;
		editorOpen = true;
	}

	/** Drops `?pick=1` once the form is done, so a reload does not reopen it. */
	async function clearPickParam(): Promise<void> {
		if (!page.url.searchParams.has('pick')) {
			return;
		}
		const url = new URL(page.url.href);
		url.searchParams.delete('pick');
		await goto(`${url.pathname}${url.search}${url.hash}`, { replace: true, shallow: true });
	}

	async function refresh(): Promise<void> {
		await Promise.all([invalidate('app:picks'), invalidate('app:feed')]);
	}

	const handleSet: SubmitFunction = () => {
		submitting = true;
		errorMessage = null;
		const wasPicked = pick !== null;
		return async ({ result }) => {
			submitting = false;
			if (result.type === 'success') {
				editorOpen = false;
				toasts.push(wasPicked ? t('picks.noteSaved') : t('picks.added'), { tone: 'success' });
				await clearPickParam();
				await refresh();
				return;
			}
			if (result.type === 'failure') {
				const data = result.data as
					{ errorMessage?: string; fieldErrors?: Record<string, string[]> } | undefined;
				errorMessage = data?.fieldErrors?.note?.[0] ?? data?.errorMessage ?? t('picks.failed');
				return;
			}
			errorMessage = t('picks.failed');
		};
	};

	const handleRemove: SubmitFunction = () => {
		submitting = true;
		errorMessage = null;
		return async ({ result }) => {
			submitting = false;
			if (result.type === 'success') {
				editorOpen = false;
				note = '';
				toasts.push(t('picks.removed'), { tone: 'success' });
				await clearPickParam();
				await refresh();
				return;
			}
			const data = result.type === 'failure' ? (result.data as { errorMessage?: string }) : null;
			toasts.push(data?.errorMessage ?? t('common.actionFailed'), { tone: 'error' });
		};
	};
</script>

{#if pick || isAdmin}
	<section
		id="curator-pick"
		class="curator-pick-panel grid scroll-mt-20 gap-3 rounded-xl border bg-card p-4 shadow-sm"
		aria-labelledby="curator-pick-heading"
	>
		<h2
			id="curator-pick-heading"
			class="flex items-center gap-2 text-[13px] font-semibold tracking-[-0.005em]"
		>
			<Award class="size-4 text-primary" aria-hidden="true" />
			{t('picks.panelHeading')}
		</h2>

		{#if pick}
			{#if pick.note}
				<blockquote class="pick-note text-[14px] leading-relaxed text-pretty italic">
					{pick.note}
				</blockquote>
			{/if}
			<p class="flex items-center gap-2 text-[12.5px] text-muted-foreground">
				<MemberAvatar
					id={pick.curator.id}
					name={pick.curator.name}
					avatarAssetKey={pick.curator.avatarAssetKey}
					class="size-5 text-[9px]"
				/>
				<span>
					{t('picks.pickedByOn', {
						name: pick.curator.name,
						date: formatWhen(pick.createdAt)
					})}
				</span>
			</p>
		{:else}
			<p class="text-[13px] text-muted-foreground">{t('picks.notInPicks')}</p>
		{/if}

		{#if isAdmin}
			{#if editorOpen}
				<form
					method="POST"
					action="/resources/{resourceId}?/setPick"
					class="pick-editor grid gap-2"
					use:enhance={handleSet}
				>
					<input type="hidden" name="resourceId" value={resourceId} />
					<input type="hidden" name="returnTo" value={returnTo} />
					<label for="curator-note" class="text-[13px] font-medium">
						{t('picks.noteLabel')}
						<span class="font-normal text-muted-foreground">{t('common.optionalParen')}</span>
					</label>
					<Textarea
						id="curator-note"
						name="note"
						rows={3}
						bind:value={note}
						bind:ref={textareaEl}
						placeholder={t('picks.notePlaceholder')}
						aria-describedby="curator-note-hint{errorMessage ? ' curator-note-error' : ''}"
						aria-invalid={tooLong || errorMessage ? 'true' : undefined}
					/>
					<div class="flex items-start justify-between gap-3 text-[12px] text-muted-foreground">
						<p id="curator-note-hint">
							{t('picks.noteHint', { max: MAX_CURATOR_NOTE_LENGTH })}
						</p>
						<span class="shrink-0 tabular-nums" class:text-destructive={tooLong}>
							{noteLength}/{MAX_CURATOR_NOTE_LENGTH}
						</span>
					</div>
					{#if errorMessage}
						<p id="curator-note-error" class="text-[12.5px] text-destructive" role="alert">
							{errorMessage}
						</p>
					{/if}
					<div class="flex flex-wrap gap-2">
						<button
							type="submit"
							class={buttonVariants({ size: 'sm' })}
							disabled={submitting || tooLong}
						>
							{submitting ? t('common.saving') : pick ? t('picks.saveNote') : t('picks.add')}
						</button>
						<button
							type="button"
							class={buttonVariants({ variant: 'ghost', size: 'sm' })}
							onclick={() => {
								editorOpen = false;
								void clearPickParam();
							}}
						>
							{t('common.cancel')}
						</button>
					</div>
				</form>
			{:else}
				<div class="flex flex-wrap gap-2">
					<button
						type="button"
						class={buttonVariants({ variant: pick ? 'outline' : 'default', size: 'sm' })}
						onclick={openEditor}
					>
						{pick ? t('picks.editNote') : t('picks.add')}
					</button>
					{#if pick}
						<form
							method="POST"
							action="/resources/{resourceId}?/removePick"
							use:enhance={handleRemove}
						>
							<input type="hidden" name="resourceId" value={resourceId} />
							<input type="hidden" name="returnTo" value={returnTo} />
							<button
								type="submit"
								class={buttonVariants({ variant: 'ghost', size: 'sm' })}
								disabled={submitting}
							>
								{submitting ? t('picks.removing') : t('picks.remove')}
							</button>
						</form>
					{/if}
				</div>
			{/if}
		{/if}
	</section>
{/if}
