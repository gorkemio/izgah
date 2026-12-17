import crypto from 'node:crypto';
import { expect, test, type BrowserContext } from '@playwright/test';
import { makeSignature } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../../src/lib/server/db/schema';
import {
	auditLogs,
	canonicalResources,
	curatorPicks,
	linkShares,
	sessions,
	users
} from '../../src/lib/server/db/schema';
import { assertTestDatabaseUrl, migrateTestDb } from '../setup/db';

const AUTH_SECRET = process.env.BETTER_AUTH_SECRET ?? 'test-only-secret-key-at-least-32-chars!!';

/**
 * Curator picks end to end (docs/designs/izgah-curator-picks.md): an admin picks from the entry
 * menu, the pick shows in the strip, on the entry and in the archive; members see no controls.
 */

// Own pool: Playwright reuses one worker across spec files (same pattern as m6/m7/m13).
const localSql = postgres(assertTestDatabaseUrl(process.env.TEST_DATABASE_URL), {
	max: 4,
	onnotice: () => {}
});
const testDb = drizzle(localSql, { schema });

async function resetTestDb(): Promise<void> {
	await localSql`
		TRUNCATE TABLE
			public.curator_picks,
			public.notifications,
			public.resource_comments,
			public.resource_likes,
			public.search_logs,
			public.audit_logs,
			public.link_share_sections,
			public.link_shares,
			public.unfurl_jobs,
			public.canonical_resources,
			public.media_assets,
			public.sections,
			public.api_keys,
			public.invite_tokens,
			public.verifications,
			public.accounts,
			public.sessions,
			public.users
		RESTART IDENTITY CASCADE
	`;
}

async function seedUserWithSession(options: {
	name: string;
	email: string;
	role?: 'admin' | 'member';
}) {
	const [user] = await testDb
		.insert(users)
		.values({
			name: options.name,
			email: options.email.toLowerCase(),
			emailVerified: true,
			role: options.role ?? 'member',
			isActive: true,
			authVersion: 1
		})
		.returning({ id: users.id, name: users.name });

	const sessionToken = crypto.randomBytes(32).toString('base64url');
	await testDb.insert(sessions).values({
		token: sessionToken,
		userId: user.id,
		expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
		userAuthVersion: 1
	});
	const signature = await makeSignature(sessionToken, AUTH_SECRET);
	return { ...user, cookieValue: `${sessionToken}.${signature}` };
}

async function attachSessionCookie(context: BrowserContext, cookieValue: string): Promise<void> {
	await context.clearCookies();
	await context.addCookies([
		{
			name: 'better-auth.session_token',
			value: cookieValue,
			domain: '127.0.0.1',
			path: '/',
			httpOnly: true,
			sameSite: 'Lax'
		}
	]);
}

async function seedShare(options: { authorId: string; slug: string; title: string }) {
	const url = `https://secki.example/${options.slug}`;
	const [resource] = await testDb
		.insert(canonicalResources)
		.values({
			canonicalUrl: url,
			domain: 'secki.example',
			unfurlStatus: 'ready',
			title: options.title
		})
		.returning({ id: canonicalResources.id });
	await testDb.insert(linkShares).values({
		resourceId: resource.id,
		authorId: options.authorId,
		rawUrl: url,
		isFeedVisible: true,
		sourceChannel: 'web'
	});
	return resource.id;
}

const NOTE = 'Yayın öncesi herkes bunu okusun.';

test.describe('Curator picks (docs/designs/izgah-curator-picks.md)', () => {
	test.beforeAll(async () => {
		await migrateTestDb();
	});

	test.beforeEach(async () => {
		await resetTestDb();
	});

	test.afterAll(async () => {
		await localSql.end({ timeout: 5 });
	});

	test('an admin picks from the entry menu; the pick shows in the strip, on the entry and in the archive, then is removed', async ({
		page,
		context
	}) => {
		const admin = await seedUserWithSession({
			name: 'Elif Kuratör',
			email: 'elif@izgah.test',
			role: 'admin'
		});
		const member = await seedUserWithSession({ name: 'Mert Üye', email: 'mert@izgah.test' });
		const resourceId = await seedShare({
			authorId: member.id,
			slug: 'secilecek',
			title: 'Seçilecek yazı'
		});
		await seedShare({ authorId: member.id, slug: 'siradan', title: 'Sıradan yazı' });

		await attachSessionCookie(context, admin.cookieValue);
		await page.goto('/');
		await expect(page.locator('html[data-hydrated]')).toBeAttached();

		// No picks yet: the admin sees the hint, not the strip.
		await expect(page.getByRole('region', { name: 'Kuratör seçimleri' })).toHaveCount(0);
		await expect(page.getByRole('complementary', { name: 'Kuratör seçimleri' })).toBeVisible();

		const card = page.locator('article.share-card', { hasText: 'Seçilecek yazı' });
		await card.hover();
		await card.getByRole('button', { name: 'Paylaşım işlemleri' }).click();
		await page.getByRole('link', { name: 'Seçkilere ekle' }).click();

		await expect(page).toHaveURL(new RegExp(`/resources/${resourceId}\\?pick=1`));
		const panel = page.locator('#curator-pick');
		await expect(panel.getByLabel(/Neden bu bağlantı/)).toBeFocused();
		await panel.getByLabel(/Neden bu bağlantı/).fill(NOTE);
		await panel.getByRole('button', { name: 'Seçkilere ekle' }).click();

		await expect(panel.locator('blockquote')).toHaveText(NOTE);
		await expect(panel).toContainText('Elif Kuratör seçti');
		await expect(page).not.toHaveURL(/pick=1/);
		await expect(panel.getByRole('button', { name: 'Seçkilerden çıkar' })).toBeVisible();

		await page.goto('/');
		const strip = page.getByRole('region', { name: 'Kuratör seçimleri' });
		await expect(strip.getByRole('link', { name: 'Seçilecek yazı', exact: true })).toHaveAttribute(
			'href',
			'https://secki.example/secilecek'
		);
		await expect(strip).toContainText(NOTE);
		await expect(strip).toContainText('Elif Kuratör seçti');
		await expect(
			page
				.locator('article.share-card', { hasText: 'Seçilecek yazı' })
				.getByRole('link', { name: 'Kuratör seçimi: Seçilecek yazı' })
		).toBeVisible();
		await expect(
			page
				.locator('article.share-card', { hasText: 'Sıradan yazı' })
				.getByRole('link', { name: /^Kuratör seçimi/ })
		).toHaveCount(0);

		await strip.getByRole('link', { name: /Tüm seçkiler/ }).click();
		await expect(page).toHaveURL(/\/picks$/);
		await expect(page.locator('#main-content h1')).toHaveText('Kuratör seçimleri');
		const entry = page.getByRole('listitem').filter({ hasText: 'Seçilecek yazı' });
		await expect(entry).toContainText('No. 1');
		await expect(entry).toContainText(NOTE);
		await expect(entry).toContainText('paylaşan: Mert Üye');

		await entry.getByRole('button', { name: 'Seçkilerden çıkar: Seçilecek yazı' }).click();
		await expect(page.getByText('Henüz seçim yok.')).toBeVisible();
		await expect(await testDb.select().from(curatorPicks)).toHaveLength(0);

		const audit = await testDb
			.select({ action: auditLogs.action })
			.from(auditLogs)
			.where(eq(auditLogs.targetId, resourceId));
		expect(audit.map((row) => row.action).sort()).toEqual([
			'admin.curator_pick_removed',
			'admin.curator_pick_set'
		]);
	});

	test('members see the pick but no curator controls', async ({ page, context }) => {
		const admin = await seedUserWithSession({
			name: 'Elif Kuratör',
			email: 'elif@izgah.test',
			role: 'admin'
		});
		const member = await seedUserWithSession({ name: 'Mert Üye', email: 'mert@izgah.test' });
		const pickedId = await seedShare({ authorId: member.id, slug: 'secili', title: 'Seçili yazı' });
		const plainId = await seedShare({ authorId: member.id, slug: 'duz', title: 'Düz yazı' });
		await testDb
			.insert(curatorPicks)
			.values({ resourceId: pickedId, curatorId: admin.id, note: NOTE });

		await attachSessionCookie(context, member.cookieValue);

		await page.goto(`/resources/${plainId}?pick=1`);
		await expect(page.locator('#main-content h1')).toBeVisible();
		await expect(page.locator('#curator-pick')).toHaveCount(0);

		await page.goto(`/resources/${pickedId}?pick=1`);
		const panel = page.locator('#curator-pick');
		await expect(panel.locator('blockquote')).toHaveText(NOTE);
		await expect(panel.locator('form, textarea')).toHaveCount(0);
		await expect(panel.getByRole('button')).toHaveCount(0);

		await page.goto('/');
		await expect(page.locator('html[data-hydrated]')).toBeAttached();
		await expect(page.getByRole('complementary', { name: 'Kuratör seçimleri' })).toHaveCount(0);
		// The member owns the share, so the entry menu exists, without the curator entry.
		const card = page.locator('article.share-card', { hasText: 'Düz yazı' });
		await card.hover();
		await card.getByRole('button', { name: 'Paylaşım işlemleri' }).click();
		await expect(page.getByRole('button', { name: 'Düzenle' })).toBeVisible();
		await expect(page.getByRole('link', { name: 'Seçkilere ekle' })).toHaveCount(0);

		await page.goto('/picks');
		await expect(page.getByRole('listitem').filter({ hasText: 'Seçili yazı' })).toBeVisible();
		await expect(page.getByRole('button', { name: /Seçkilerden çıkar/ })).toHaveCount(0);
		await expect(page.getByRole('link', { name: 'Notu düzenle' })).toHaveCount(0);
	});

	test('@mobile the top bar links to the archive and the strip fits the screen', async ({
		page,
		context
	}) => {
		const admin = await seedUserWithSession({
			name: 'Elif Kuratör',
			email: 'elif@izgah.test',
			role: 'admin'
		});
		const first = await seedShare({
			authorId: admin.id,
			slug: 'mobil-1',
			title: 'Mobil seçim bir'
		});
		const second = await seedShare({
			authorId: admin.id,
			slug: 'mobil-2',
			title: 'Mobil seçim iki'
		});
		await testDb.insert(curatorPicks).values([
			{ resourceId: first, curatorId: admin.id, note: NOTE },
			{ resourceId: second, curatorId: admin.id, createdAt: new Date(Date.now() - 3600_000) }
		]);

		await attachSessionCookie(context, admin.cookieValue);
		await page.goto('/');

		const strip = page.getByRole('region', { name: 'Kuratör seçimleri' });
		await expect(strip).toBeVisible();
		const overflow = await page.evaluate(
			() => document.documentElement.scrollWidth - document.documentElement.clientWidth
		);
		expect(overflow).toBeLessThanOrEqual(0);

		await page.getByRole('link', { name: 'Kuratör seçimleri', exact: true }).click();
		await expect(page).toHaveURL(/\/picks$/);
		await expect(page.locator('#main-content h1')).toHaveText('Kuratör seçimleri');
		await expect(page.getByRole('listitem').filter({ hasText: 'Mobil seçim bir' })).toContainText(
			'No. 2'
		);
	});
});
