import crypto from 'node:crypto';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { makeSignature } from 'better-auth/crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../../src/lib/server/db/schema';
import { assertTestDatabaseUrl, migrateTestDb } from '../setup/db';

const AUTH_SECRET = process.env.BETTER_AUTH_SECRET ?? 'test-only-secret-key-at-least-32-chars!!';
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * Settings, administration, sign-in and error pages (docs/designs/izgah-ui-v6.md §8).
 */

// Own pool: Playwright reuses one worker across spec files (same pattern as m18).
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

/** A signed-in admin with a colleague and three links: two today, one two days ago. */
async function seed(context: BrowserContext): Promise<void> {
	const [admin] = await testDb
		.insert(schema.users)
		.values(
			['Yönetici Kişi', 'Ekip Üyesi'].map((name, index) => ({
				name,
				email: `m22-${index}@izgah.test`,
				emailVerified: true,
				role: index === 0 ? ('admin' as const) : ('member' as const),
				isActive: true,
				authVersion: 1
			}))
		)
		.returning({ id: schema.users.id });
	const resources = await testDb
		.insert(schema.canonicalResources)
		.values(
			[0, 1, 2].map((index) => ({
				canonicalUrl: `https://gun.example/${index}`,
				domain: 'gun.example',
				unfurlStatus: 'ready' as const,
				title: `Gün yazısı ${index}`
			}))
		)
		.returning({ id: schema.canonicalResources.id });
	await testDb.insert(schema.linkShares).values(
		resources.map(({ id }, index) => ({
			resourceId: id,
			authorId: admin.id,
			rawUrl: `https://gun.example/${index}`,
			isFeedVisible: true,
			sourceChannel: index === 0 ? ('api' as const) : ('web' as const),
			createdAt: new Date(Date.now() - (index === 2 ? 2 * DAY_MS : 0))
		}))
	);

	const token = crypto.randomBytes(32).toString('base64url');
	await testDb.insert(schema.sessions).values({
		token,
		userId: admin.id,
		expiresAt: new Date(Date.now() + DAY_MS),
		userAuthVersion: 1
	});
	await context.clearCookies();
	await context.addCookies([
		{
			name: 'better-auth.session_token',
			value: `${token}.${await makeSignature(token, AUTH_SECRET)}`,
			domain: '127.0.0.1',
			path: '/',
			httpOnly: true,
			sameSite: 'Lax'
		}
	]);
}

async function open(page: Page, path: string, width = 1280, height = 800): Promise<void> {
	await page.setViewportSize({ width, height });
	await page.goto(path);
	await expect(page.locator('html[data-hydrated]')).toHaveCount(1);
}

/** How far the page can be scrolled sideways, in pixels. */
const overflow = (page: Page) =>
	page.evaluate(() => {
		const root = document.documentElement;
		return root.scrollWidth - root.clientWidth;
	});

test.describe('Settings, administration, sign-in and errors (docs/designs/izgah-ui-v6.md §8)', () => {
	test.beforeAll(async () => {
		await migrateTestDb();
	});

	test.beforeEach(async () => {
		await resetTestDb();
	});

	test.afterAll(async () => {
		await localSql.end({ timeout: 5 });
	});

	test('the theme cards show their own theme whatever the page wears', async ({
		page,
		context
	}) => {
		await seed(context);
		await page.emulateMedia({ colorScheme: 'light' });
		await open(page, '/settings');
		const appearance = page.getByRole('region', { name: 'Görünüm' });
		const ground = (name: string) =>
			appearance
				.locator('.choice')
				.filter({ has: page.getByRole('radio', { name, exact: true }) })
				.locator('[data-scheme]')
				.first()
				.evaluate((node) => getComputedStyle(node).backgroundColor);
		const [light, dark] = [await ground('Açık'), await ground('Koyu')];
		expect(light).not.toBe(dark);

		await appearance.getByRole('radio', { name: 'Koyu', exact: true }).check();
		await expect(page.locator('html')).toHaveAttribute('data-theme', 'dark');
		expect(await ground('Açık')).toBe(light);
		expect(await ground('Koyu')).toBe(dark);

		// Reduced effects apply at once and are remembered.
		await appearance.getByRole('radio', { name: 'Azaltılmış' }).check();
		await expect(page.locator('html')).toHaveAttribute('data-effects', 'reduced');
		await expect
			.poll(async () => (await context.cookies()).find((c) => c.name === 'izgah_effects')?.value)
			.toBe('reduced');
	});

	test('a day chart is read with the arrow keys', async ({ page, context }) => {
		await seed(context);
		await open(page, '/admin/metrics');
		const chart = page.getByRole('img', { name: /^Günlük iz\. Son 30 gün: 3 iz\./ });
		const readout = page.locator('.day-chart').first().locator('.readout');
		await expect(readout).toContainText('3');

		await chart.focus();
		await page.keyboard.press('End');
		await expect(readout).toContainText(/2\s*iz · Bugün/);
		await expect(readout).toContainText('1 tanesi API ile');
		await page.keyboard.press('ArrowLeft');
		await expect(readout).toContainText(/0\s*iz · Dün/);
		await page.keyboard.press('ArrowLeft');
		await expect(readout).toContainText(/1\s*iz/);
		await chart.blur();
		await expect(readout).toContainText('Son 30 gün');
	});

	test('the member table fits, and saves a role only once it differs', async ({
		page,
		context
	}) => {
		await seed(context);
		await open(page, '/admin/users');
		const row = page.locator('tbody tr').filter({ hasText: 'Ekip Üyesi' });
		const save = row.getByRole('button', { name: /Rolü kaydet/ });
		await expect(save).toHaveCount(0);
		await row.getByLabel('Ekip Üyesi için rol').selectOption('admin');
		await expect(save).toBeVisible();
		await row.getByLabel('Ekip Üyesi için rol').selectOption('member');
		await expect(save).toHaveCount(0);

		// The last column is inside the card, and its menu inside the window.
		const menuButton = row.getByRole('button', { name: 'Ekip Üyesi için işlemler' });
		await menuButton.scrollIntoViewIfNeeded();
		await expect(menuButton).toBeInViewport({ ratio: 1 });
		// Opened with the keyboard: Safari does not focus a button that is clicked.
		await menuButton.focus();
		await page.keyboard.press('Enter');
		await expect(row.getByRole('button', { name: /Pasifleştir/ })).toBeInViewport({ ratio: 1 });
		await page.keyboard.press('Escape');
		await expect(row.getByRole('button', { name: /Pasifleştir/ })).toBeHidden();
		await expect(menuButton).toBeFocused();
	});

	test('nothing runs off the side of a small phone', async ({ page, context }) => {
		await seed(context);
		for (const path of [
			'/settings',
			'/settings/api-keys',
			'/admin/users',
			'/admin/audit',
			'/admin/metrics',
			'/admin/ai',
			'/admin/jobs'
		]) {
			await open(page, path, 360, 700);
			expect(await overflow(page), path).toBeLessThanOrEqual(0);
		}
		// The filter stays inside its card, too.
		await page.goto('/admin/audit');
		await expect(page.getByLabel('İşlem türü')).toBeInViewport({ ratio: 1 });
	});

	test('the sign-in wall settles once and is still under reduced effects', async ({
		page,
		context
	}) => {
		await context.clearCookies();
		await page.setViewportSize({ width: 1280, height: 720 });
		await page.goto('/login');
		await expect(page.locator('.wall .tile')).toHaveCount(24);
		const running = () =>
			page.evaluate(
				() => document.getAnimations().filter((item) => item.playState === 'running').length
			);
		await expect.poll(running, { timeout: 5000 }).toBe(0);
		// The page needs no scrolling at a common laptop size.
		expect(
			await page.evaluate(() => document.documentElement.scrollHeight - window.innerHeight)
		).toBeLessThanOrEqual(0);

		await page.emulateMedia({ reducedMotion: 'reduce' });
		await page.reload();
		const tile = page.locator('.wall .tile').last();
		await expect(tile).toHaveCSS('opacity', '1');
		expect(await running()).toBe(0);
	});

	test('an error page says its status and offers another try only where that helps', async ({
		page,
		context
	}) => {
		await seed(context);
		await open(page, '/resources/00000000-0000-4000-8000-000000000000');
		const error = page.locator('.error-content');
		await expect(error.getByText('404', { exact: true })).toBeAttached();
		await expect(error.getByRole('link', { name: 'Tekrar dene' })).toHaveCount(0);
		await expect(error.getByRole('button', { name: 'İstek kimliğini kopyala' })).toBeVisible();
	});
});
