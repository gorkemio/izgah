import crypto from 'node:crypto';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { makeSignature } from 'better-auth/crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../../src/lib/server/db/schema';
import { canonicalResources, linkShares, sessions, users } from '../../src/lib/server/db/schema';
import { assertTestDatabaseUrl, migrateTestDb } from '../setup/db';

const AUTH_SECRET = process.env.BETTER_AUTH_SECRET ?? 'test-only-secret-key-at-least-32-chars!!';
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The shell (docs/designs/izgah-ui-v6.md §7, §17.2): the command palette, the theme change, the
 * mobile tab bar, liking and copying.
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

/** A signed-in member, one section and eight links from two sites. */
async function seed(context: BrowserContext): Promise<void> {
	const [user] = await testDb
		.insert(users)
		.values({
			name: 'Kabuk Üyesi',
			email: 'kabuk@izgah.test',
			emailVerified: true,
			role: 'member',
			isActive: true,
			authVersion: 1
		})
		.returning({ id: users.id });
	await testDb
		.insert(schema.sections)
		.values({ slug: 'arayuz', name: 'Arayüz', createdById: user.id });
	for (let index = 0; index < 8; index += 1) {
		const domain = index < 5 ? 'cok.example' : 'az.example';
		const url = `https://${domain}/yazi-${index}`;
		const [resource] = await testDb
			.insert(canonicalResources)
			.values({
				canonicalUrl: url,
				domain,
				unfurlStatus: 'ready',
				title: `Kabuk yazısı ${index}`,
				description: 'Uzun bir açıklama. '.repeat(12)
			})
			.returning({ id: canonicalResources.id });
		await testDb.insert(linkShares).values({
			resourceId: resource.id,
			authorId: user.id,
			rawUrl: url,
			isFeedVisible: true,
			sourceChannel: 'web',
			createdAt: new Date(Date.now() - index * 1000)
		});
	}

	const token = crypto.randomBytes(32).toString('base64url');
	await testDb.insert(sessions).values({
		token,
		userId: user.id,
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

async function openHome(page: Page, width: number, height: number): Promise<void> {
	await page.setViewportSize({ width, height });
	await page.goto('/');
	await expect(page.locator('html[data-entered]')).toHaveCount(1);
}

test.describe('Shell (docs/designs/izgah-ui-v6.md §7, §17.2)', () => {
	test.beforeAll(async () => {
		await migrateTestDb();
	});

	test.beforeEach(async ({ context }) => {
		await resetTestDb();
		await seed(context);
	});

	test.afterAll(async () => {
		await localSql.end({ timeout: 5 });
	});

	test('⌘K offers sections and sites, previews the selected row and remembers searches', async ({
		page
	}) => {
		await openHome(page, 1280, 800);
		await page.keyboard.press('Control+k');
		const dialog = page.locator('#command-palette-dialog');
		const input = dialog.getByRole('combobox');
		const listbox = dialog.getByRole('listbox');
		const preview = dialog.locator('.preview');

		await expect(listbox.getByRole('option', { selected: true })).toContainText('Arayüz');
		const sites = listbox.getByRole('group', { name: 'Popüler siteler' }).getByRole('option');
		await expect(sites).toHaveCount(2);
		await expect(sites.first()).toContainText('cok.example');
		await expect(listbox.getByRole('group', { name: 'Son aramalar' })).toHaveCount(0);

		await page.keyboard.press('ArrowDown');
		await expect(listbox.getByRole('option', { selected: true })).toContainText('cok.example');
		await expect(preview).toContainText('cok.example');

		await input.fill('yazısı 3');
		await expect(listbox.getByRole('option', { selected: true })).toContainText('Kabuk yazısı 3');
		await expect(preview).toContainText('Kabuk yazısı 3');
		await page.keyboard.press('Enter');
		await expect(page.locator('#main-content h1')).toHaveText('Kabuk yazısı 3');

		// The words that led somewhere are offered again, and can be forgotten.
		await page.keyboard.press('Control+k');
		const recent = listbox.getByRole('group', { name: 'Son aramalar' }).getByRole('option');
		await expect(recent).toHaveText([/yazısı 3/]);
		await recent.click();
		await expect(input).toHaveValue('yazısı 3');
		await dialog.getByRole('button', { name: 'Aramayı temizle' }).first().click();
		await dialog.getByRole('button', { name: 'Son aramaları temizle' }).click();
		await expect(recent).toHaveCount(0);
		await expect(input).toBeFocused();

		// Only links are logged as searches from the search page itself.
		expect(await testDb.select().from(schema.searchLogs)).toHaveLength(0);
	});

	test('⌘K leads out of a scope that has nothing, and has no preview on a narrow window', async ({
		page
	}) => {
		await openHome(page, 900, 800);
		await page.keyboard.press('Control+k');
		const dialog = page.locator('#command-palette-dialog');
		await expect(dialog.locator('.preview')).toBeHidden();
		await dialog.getByRole('button', { name: 'Eylemler' }).click();
		await dialog.getByRole('combobox').fill('arayuz');
		await dialog.getByRole('button', { name: 'Tümünde ara' }).click();
		await expect(dialog.getByRole('option', { selected: true })).toContainText('Arayüz');
	});

	test('a theme opens from its control and leaves nothing behind; reduced motion skips it', async ({
		page
	}) => {
		await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'no-preference' });
		await openHome(page, 1280, 800);
		const html = page.locator('html');
		const hasTransitions = await page.evaluate(() => 'startViewTransition' in document);
		await page.evaluate(() => {
			const seen: string[] = [];
			(window as unknown as { seen: string[] }).seen = seen;
			const animate = Element.prototype.animate;
			Element.prototype.animate = function (...args) {
				const options = args[1];
				if (typeof options === 'object' && options.pseudoElement) {
					seen.push(options.pseudoElement);
				}
				return animate.apply(this, args);
			};
		});
		const revealed = () =>
			page.evaluate(() => (window as unknown as { seen: string[] }).seen.length);

		await page.getByRole('button', { name: 'Hesap menüsü' }).click();
		await page.getByRole('radio', { name: 'Koyu' }).check();
		await expect(html).toHaveAttribute('data-theme', 'dark');
		await expect.poll(revealed).toBe(hasTransitions ? 1 : 0);
		await expect(html).not.toHaveAttribute('data-vt-theme');

		await page.emulateMedia({ colorScheme: 'light', reducedMotion: 'reduce' });
		await page.getByRole('radio', { name: 'Açık' }).check();
		await expect(html).toHaveAttribute('data-theme', 'light');
		expect(await revealed()).toBe(hasTransitions ? 1 : 0);
	});

	test('taps on Like settle on the last one, and Copy answers in the button without a clipboard API', async ({
		page
	}) => {
		await page.addInitScript(() => {
			Object.defineProperty(navigator, 'clipboard', { value: undefined, configurable: true });
		});
		await openHome(page, 1280, 800);
		const card = page.locator('article.share-card').first();
		const like = card.getByRole('button', { name: /Beğen|beğeni/ });

		// The first request is held back, so the other taps arrive while it is on its way.
		let release = () => {};
		const held = new Promise<void>((resolve) => (release = resolve));
		const sent: string[] = [];
		await page.route('**/*toggleLike*', async (route) => {
			sent.push(route.request().postData()?.includes('true') ? 'like' : 'unlike');
			if (sent.length === 1) {
				await held;
			}
			await route.continue();
		});
		await like.click();
		await expect(like).toHaveAttribute('aria-pressed', 'true');
		await like.click();
		await expect(like).toHaveAttribute('aria-pressed', 'false');
		release();
		await expect.poll(() => sent).toEqual(['like', 'unlike']);
		await expect
			.poll(async () => (await testDb.select().from(schema.resourceLikes)).length)
			.toBe(0);
		await expect(like).toHaveAttribute('aria-pressed', 'false');

		const copy = card.getByRole('button', { name: /bağlantısını kopyala/ });
		await copy.click();
		await expect(copy).toHaveAttribute('data-status', 'copied');
		await expect(copy).toHaveAttribute('data-status', 'idle', { timeout: 4000 });
	});

	test('the mobile tab bar leaves while the page scrolls down and returns on the way up', async ({
		page
	}) => {
		await page.emulateMedia({ reducedMotion: 'no-preference' });
		await openHome(page, 390, 700);
		const bar = page.locator('.tab-bar');
		await expect(bar).toBeInViewport();
		await page.evaluate(() => window.scrollTo(0, 400));
		await expect(bar).toHaveAttribute('data-hidden');
		await page.evaluate(() => window.scrollTo(0, 340));
		await expect(bar).not.toHaveAttribute('data-hidden');
		await expect(bar).toBeInViewport();
	});
});
