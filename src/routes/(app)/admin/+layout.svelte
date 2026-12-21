<script lang="ts">
	import { t } from '#lib/i18n/index.ts';
	import type { Snippet } from 'svelte';
	import { page } from '$app/state';
	import { NavTabs } from '#lib/components/ui/nav-tabs/index.ts';
	import type { LayoutData } from './$types';

	let { data, children }: { data: LayoutData; children: Snippet } = $props();

	const navItems = $derived([
		{ href: '/admin/users', label: t('admin.tab.members'), badge: null },
		{ href: '/admin/sections', label: t('admin.tab.sections'), badge: null },
		{
			href: '/admin/unassigned',
			label: t('admin.tab.unassigned'),
			badge: data.unassignedCount > 0 ? data.unassignedCount : null
		},
		{
			href: '/admin/jobs',
			label: t('admin.tab.jobs'),
			badge: data.deadJobsCount > 0 ? data.deadJobsCount : null
		},
		{
			href: '/admin/ai',
			label: t('admin.tab.ai'),
			badge: data.aiAttentionCount > 0 ? data.aiAttentionCount : null
		},
		{ href: '/admin/audit', label: t('admin.tab.audit'), badge: null },
		{ href: '/admin/metrics', label: t('admin.tab.metrics'), badge: null }
	]);

	function isActive(href: string): boolean {
		return page.url.pathname === href || page.url.pathname.startsWith(`${href}/`);
	}

	const tabs = $derived(
		navItems.map((item) => ({
			href: item.href,
			label: item.label,
			current: isActive(item.href),
			badge:
				item.badge === null
					? null
					: { text: String(item.badge), label: t('admin.pendingCount', { count: item.badge }) }
		}))
	);
</script>

<div class="admin-container">
	<nav aria-label={t('admin.tabs')}>
		<NavTabs items={tabs} />
	</nav>

	{@render children()}
</div>

<style>
	.admin-container {
		inline-size: 100%;
		max-inline-size: var(--wide-w);
		margin-inline: auto;
		padding: 0;
		display: flex;
		flex-direction: column;
		gap: var(--space-5);
	}
</style>
