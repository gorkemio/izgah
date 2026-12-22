<!--
	App rail (≥ 768px) and mobile top bar (< 768px), docs/designs/izgah-ui-v5.md §4.

	Jade: solid surfaces and hairlines, icons with labels, the accent only on the active item. Below
	768px the bar is glass and draws its hairline once the page has scrolled (izgah-ui-v6.md §7). Accessible names and E2E hooks follow izgah-ui-v2.md §12 (one "Ana gezinme" landmark at
	every width: below 768px the rail navigation is display:none and BottomTabBar takes over).
-->
<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import { instanceName } from '#lib/instance.ts';
	import { page } from '$app/state';
	import ArrowRight from '@lucide/svelte/icons/arrow-right';
	import Award from '@lucide/svelte/icons/award';
	import KeyRound from '@lucide/svelte/icons/key-round';
	import LogOut from '@lucide/svelte/icons/log-out';
	import Plus from '@lucide/svelte/icons/plus';
	import Search from '@lucide/svelte/icons/search';
	import Settings from '@lucide/svelte/icons/settings';
	import ChevronsUpDown from '@lucide/svelte/icons/chevrons-up-down';
	import NotificationBell from '#lib/components/notifications/NotificationBell.svelte';
	import ThemeForm from '#lib/components/shell/ThemeForm.svelte';
	import PopoverPanel from '#lib/components/platform/PopoverPanel.svelte';
	import RailNav from '#lib/components/shell/RailNav.svelte';
	import { clearRecentSearches } from '#lib/client/recent-searches.ts';
	import { glide } from '#lib/motion/pointer.ts';
	import MemberAvatar from '#lib/components/member/MemberAvatar.svelte';

	interface SectionLink {
		id: string;
		slug: string;
		name: string;
		tone: number | null;
		icon: string | null;
	}

	interface Props {
		user: { id: string; name: string; role: 'member' | 'admin'; avatarAssetKey?: string | null };
		sections: SectionLink[];
		/** Links per section id. */
		sectionCounts: Record<string, number>;
		theme: 'light' | 'dark' | 'system';
		activeSection: SectionLink | null;
		headerQuery: string;
		scopeInCurrentSection: boolean;
		onQueryInput: (value: string) => void;
		onScopeChange: (checked: boolean) => void;
		onCompose: () => void;
	}

	let {
		user,
		sections,
		sectionCounts,
		theme,
		activeSection,
		headerQuery,
		scopeInCurrentSection,
		onQueryInput,
		onScopeChange,
		onCompose
	}: Props = $props();

	/**
	 * Wordmark (izgah-ui-v4.md §5, kept by v5 §13): "iz" in the foreground, the rest muted. Applied
	 * only when the instance name starts with "iz"; any other name is shown as one word.
	 */
	const wordmark = $derived.by(() => {
		const name = instanceName();
		return name.toLocaleLowerCase('tr').startsWith('iz') && name.length > 2
			? { head: name.slice(0, 2), tail: name.slice(2) }
			: null;
	});

	const pathname = $derived(page.url.pathname);
	const onSearchPage = $derived(pathname === '/search');

	function handleCompose(event: MouseEvent): void {
		event.preventDefault();
		onCompose();
	}

	const menuItem =
		'account-item glide-row flex min-h-8 w-full items-center gap-2.5 px-2 text-[13px] text-foreground no-underline pointer-coarse:min-h-11';
</script>

<header
	class="site-header is-rail sticky top-0 z-30 self-start border-hairline max-md:flex max-md:h-(--header-h) max-md:items-center max-md:justify-between max-md:border-b max-md:glass max-md:px-(--gutter) md:h-dvh md:border-r md:bg-sidebar"
>
	<div class="contents md:flex md:h-full md:flex-col md:gap-1 md:overflow-y-auto md:p-3">
		<!-- Brand -->
		<a
			href="/"
			class="flex items-center gap-2 rounded-lg px-1.5 py-1 text-foreground no-underline md:mb-2"
		>
			<span class="grid size-6 place-items-center rounded-[7px] bg-primary" aria-hidden="true">
				<span class="size-1.5 rounded-full bg-primary-foreground"></span>
			</span>
			<span class="text-[17px] tracking-[-0.02em]">
				{#if wordmark}
					<span class="font-semibold">{wordmark.head}</span><span class="text-muted-foreground">
						{wordmark.tail}
					</span>
				{:else}
					<span class="font-semibold">{instanceName()}</span>
				{/if}
			</span>
		</a>

		<!-- Search (hidden on /search, which has its own field) -->
		{#if !onSearchPage}
			<search class="rail-search max-md:hidden" aria-label={t('search.landmark')}>
				<form method="GET" action="/search" class="grid gap-1.5">
					<label for="rail-search-input" class="sr-only">
						{t('search.inInstance', { name: instanceName() })}
					</label>
					<div
						class="flex h-8 items-center gap-2 rounded-lg border border-hairline bg-background px-2.5 transition-shadow focus-within:halo"
					>
						<Search class="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
						<input
							id="rail-search-input"
							class="field-bare peer min-w-0 flex-1 pointer-fine:text-[13px]"
							type="search"
							name="q"
							value={headerQuery}
							oninput={(event) => onQueryInput(event.currentTarget.value)}
							placeholder={t('search.placeholderShort')}
							autocorrect="off"
							autocapitalize="none"
							spellcheck={false}
						/>
						<kbd
							class="rounded border border-hairline px-1 font-sans text-[10px] text-muted-foreground peer-[:not(:placeholder-shown)]:hidden"
							aria-hidden="true"
						>
							/
						</kbd>
						<button
							type="submit"
							class="-mr-1 grid size-6 place-items-center rounded-md text-muted-foreground transition-colors peer-placeholder-shown:hidden hover:bg-accent hover:text-foreground"
							aria-label={t('search.submit')}
						>
							<ArrowRight class="size-3.5" aria-hidden="true" />
						</button>
					</div>
					{#if activeSection}
						<label
							class="scope-toggle flex items-center gap-2 px-1 text-[12px] text-muted-foreground"
						>
							<input
								type="checkbox"
								name="section"
								value={activeSection.id}
								checked={scopeInCurrentSection}
								onchange={(event) => onScopeChange(event.currentTarget.checked)}
								class="accent-primary"
							/>
							<span>{t('search.thisSection')}</span>
						</label>
					{/if}
				</form>
			</search>
		{/if}

		<!-- Primary action -->
		<form method="GET" action="/" class="rail-compose mt-1.5 max-md:hidden">
			<input type="hidden" name="compose" value="1" />
			<button
				type="submit"
				class="flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-ink text-[13px] font-medium tactile transition-opacity hover:opacity-90"
				aria-label={t('nav.shareLink')}
				onclick={handleCompose}
			>
				<Plus class="size-3.5" aria-hidden="true" />
				<span>{t('nav.share')}</span>
				<kbd class="ml-1 font-sans text-[11px] opacity-60" aria-hidden="true">n</kbd>
			</button>
		</form>

		<RailNav {sections} counts={sectionCounts} isAdmin={user.role === 'admin'} />

		<!-- Picks: in the rail above; below 768px an icon link beside the bell (the tab bar is full). -->
		<a
			href="/picks"
			class="mobile-picks grid size-9 place-items-center rounded-lg text-muted-foreground no-underline transition-colors hover:bg-sidebar-accent/70 hover:text-foreground aria-[current=page]:text-foreground max-md:ml-auto md:hidden pointer-coarse:size-11"
			aria-label={t('page.picks')}
			aria-current={pathname === '/picks' ? 'page' : undefined}
		>
			<Award class="size-[18px]" aria-hidden="true" />
		</a>

		<!-- Notifications: a rail row on wide screens, an icon button in the mobile top bar -->
		<div class="rail-bell md:order-none md:mt-1">
			<NotificationBell />
		</div>

		<!-- Account -->
		<div class="rail-account mt-auto pt-3 max-md:hidden">
			<PopoverPanel
				placement="above"
				iconOnly
				triggerLabel={t('nav.accountMenu', { name: user.name })}
				triggerClass="flex w-full items-center gap-2.5 rounded-lg border-0 p-1.5 text-left transition-colors hover:bg-sidebar-accent/70 data-open:bg-sidebar-accent"
				panelClass="w-60 p-1.5"
			>
				{#snippet trigger()}
					<MemberAvatar id={user.id} name={user.name} avatarAssetKey={user.avatarAssetKey} />
					<span class="min-w-0 flex-1 leading-tight">
						<span class="block truncate text-[13px] font-medium">{user.name}</span>
						<span class="block text-[11px] text-muted-foreground">
							{user.role === 'admin' ? t('role.admin') : t('role.member')}
						</span>
					</span>
					<ChevronsUpDown class="size-3.5 text-muted-foreground" aria-hidden="true" />
				{/snippet}
				{#snippet children({ close })}
					<div class="glide-list grid gap-px" {@attach glide('.account-item')}>
						<span class="glide-highlight" data-glide-highlight aria-hidden="true"></span>
						<a href="/settings" class={menuItem} onclick={close}>
							<Settings class="size-4 text-muted-foreground" aria-hidden="true" />
							{t('nav.settings')}
						</a>
						<a href="/settings/api-keys" class={menuItem} onclick={close}>
							<KeyRound class="size-4 text-muted-foreground" aria-hidden="true" />
							{t('nav.apiKeys')}
						</a>
						<ThemeForm {theme} />
						<form method="POST" action="/logout" onsubmit={() => clearRecentSearches(user.id)}>
							<button
								type="submit"
								class={menuItem}
								aria-label={t('nav.signOutLabel', { name: user.name })}
							>
								<LogOut class="size-4 text-muted-foreground" aria-hidden="true" />
								{t('nav.signOut')}
							</button>
						</form>
					</div>
				{/snippet}
			</PopoverPanel>
		</div>
	</div>
</header>

<style>
	@media (max-width: 767px) and (prefers-reduced-motion: no-preference) {
		@supports (animation-timeline: scroll()) {
			:global(:root:not([data-effects='reduced'])) .site-header {
				animation: hairline linear both;
				animation-timeline: scroll(root);
				animation-range: 0 24px;
			}
		}
	}

	@keyframes hairline {
		from {
			border-color: transparent;
		}
	}
</style>
