<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { pageTitle } from '#lib/instance.ts';
	import { page } from '$app/state';
	import StatusTiles from '#lib/components/StatusTiles.svelte';
	import { buttonVariants } from '#lib/components/ui/button/index.ts';
	import CopyButton from '#lib/components/ui/CopyButton.svelte';
	import ArrowLeft from '@lucide/svelte/icons/arrow-left';
	import RotateCw from '@lucide/svelte/icons/rotate-cw';

	interface Props {
		/** Where the "home" link points; signed-out visitors go to /login. */
		homeHref?: string;
		homeLabel?: string;
	}

	let { homeHref = '/', homeLabel = t('error.backToFeed') }: Props = $props();

	const heading = $derived.by(() => {
		switch (page.status) {
			case 404:
				return t('error.notFound');
			case 401:
				return t('error.unauthorized');
			case 403:
				return t('error.forbidden');
			case 429:
				return t('error.tooMany');
			default:
				return page.status >= 500 ? t('error.server') : t('error.generic');
		}
	});

	const message = $derived.by(() => {
		const raw = page.error?.message;
		if (page.status === 404 && (!raw || raw === 'Not Found')) {
			return t('error.notFoundMessage');
		}
		if (page.status >= 500 && (!raw || raw === 'Internal Error')) {
			return t('error.serverMessage');
		}
		return raw ?? t('error.serverMessage');
	});

	/** Worth another try as it is: the server failed, or asked to slow down. */
	const canRetry = $derived(page.status >= 500 || page.status === 429);
</script>

<svelte:head>
	<title>{pageTitle(heading)}</title>
</svelte:head>

<!-- Error page (docs/designs/izgah-ui-v6.md §8): the status on three tiles, the message, the request
     id to quote, another try where that can help and one way back. -->
<div class="error-content mx-auto grid w-full max-w-[32rem] justify-items-start gap-3">
	<StatusTiles status={page.status} />
	<h1 tabindex="-1" class="mt-4 text-3xl font-semibold tracking-[-0.02em] outline-none">
		{heading}
	</h1>
	<p class="error-message text-[14.5px] leading-relaxed text-muted-foreground">{message}</p>
	{#if page.error?.requestId}
		<div
			class="request-id-row flex w-full flex-wrap items-center gap-2 rounded-lg border border-hairline bg-muted/50 px-3 py-2"
		>
			<p class="request-id-label min-w-0 flex-1 text-[12.5px] text-muted-foreground">
				{t('error.requestId')}
				<code id="error-request-id" class="font-mono text-[12px] break-all text-foreground">
					{page.error.requestId}
				</code>
			</p>
			<CopyButton
				text={page.error.requestId}
				label={t('error.copyRequestId')}
				announce={{ copied: t('error.copied'), failed: t('error.copyManually') }}
				class={buttonVariants({ variant: 'ghost', size: 'xs' })}
			/>
		</div>
	{/if}
	<p class="error-actions flex flex-wrap gap-2 pt-2">
		{#if canRetry}
			<a
				href={page.url.pathname + page.url.search}
				data-sveltekit-reload
				class={buttonVariants({ variant: 'outline' })}
			>
				<RotateCw aria-hidden="true" />
				<span>{t('error.tryAgain')}</span>
			</a>
		{/if}
		<a href={homeHref} class={buttonVariants()}>
			<ArrowLeft aria-hidden="true" />
			<span>{homeLabel}</span>
		</a>
	</p>
</div>
