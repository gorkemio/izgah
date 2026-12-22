import crypto from 'node:crypto';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { makeSignature } from 'better-auth/crypto';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../../src/lib/server/db/schema';
import { canonicalResources, linkShares, sessions, users } from '../../src/lib/server/db/schema';
import { assertTestDatabaseUrl, migrateTestDb } from '../setup/db';

const AUTH_SECRET = process.env.BETTER_AUTH_SECRET ?? 'test-only-secret-key-at-least-32-chars!!';
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The content screens (docs/designs/izgah-ui-v6.md §8, §17.2): sections and their look, the link's
 * page and the reading pane, picks, the search page, and the feed's paging and card menu.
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

interface Seeded {
	resourceIds: string[];
}

/** A signed-in admin, two sections and `count` links; the first is in both sections. */
async function seed(context: BrowserContext, count: number): Promise<Seeded> {
	const [user] = await testDb
		.insert(users)
		.values({
			name: 'İçerik Yöneticisi',
			email: 'icerik@izgah.test',
			emailVerified: true,
			role: 'admin',
			isActive: true,
			authVersion: 1
		})
		.returning({ id: users.id });
	const [design, code] = await testDb
		.insert(schema.sections)
		.values([
			{ slug: 'tasarim', name: 'Tasarım', sortOrder: 0, createdById: user.id },
			{ slug: 'kod', name: 'Kod', sortOrder: 1, createdById: user.id }
		])
		.returning({ id: schema.sections.id });
	const [asset] = await testDb
		.insert(schema.mediaAssets)
		.values({
			assetKey: 'c'.repeat(64),
			mimeType: 'image/webp',
			byteSize: 1000,
			width: 1200,
			height: 630
		})
		.returning({ key: schema.mediaAssets.assetKey });
	const links = Array.from({ length: count }, (_, index) => ({
		canonicalUrl: `https://${index % 2 ? 'tek' : 'cift'}.example/icerik-${index}`,
		domain: `${index % 2 ? 'tek' : 'cift'}.example`,
		unfurlStatus: 'ready' as const,
		title: `İçerik yazısı ${index}`,
		thumbnailAssetKey: index === 0 ? asset.key : null
	}));
	const resources = await testDb
		.insert(canonicalResources)
		.values(links)
		.returning({ id: canonicalResources.id });
	const shares = await testDb
		.insert(linkShares)
		.values(
			resources.map(({ id }, index) => ({
				resourceId: id,
				authorId: user.id,
				rawUrl: links[index].canonicalUrl,
				isFeedVisible: true,
				sourceChannel: 'web' as const,
				createdAt: new Date(Date.now() - index * 1000)
			}))
		)
		.returning({ id: linkShares.id });
	await testDb
		.insert(schema.linkShareSections)
		.values([
			{ shareId: shares[0].id, sectionId: code.id },
			...shares.slice(0, 6).map(({ id }) => ({ shareId: id, sectionId: design.id }))
		]);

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
	return { resourceIds: resources.map(({ id }) => id) };
}

async function open(page: Page, path: string, width = 1280, height = 800): Promise<void> {
	await page.setViewportSize({ width, height });
	await page.goto(path);
	await expect(page.locator('html[data-hydrated]')).toHaveCount(1);
}

test.describe('Content screens (docs/designs/izgah-ui-v6.md §8, §17.2)', () => {
	test.beforeAll(async () => {
		await migrateTestDb();
	});

	test.beforeEach(async ({ page }) => {
		await resetTestDb();
		// The seeded picture has no file on the disk.
		await page.route('**/media/thumbnails/**', (route) =>
			route.fulfill({
				contentType: 'image/svg+xml',
				body: '<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630"><rect width="1200" height="630" fill="teal"/></svg>'
			})
		);
	});

	test.afterAll(async () => {
		await localSql.end({ timeout: 5 });
	});

	test('a section shows its newest covers and opens; an admin gives it a colour and an icon', async ({
		page,
		context
	}) => {
		await seed(context, 6);
		await open(page, '/sections');
		const card = page.locator('[data-section-id]').filter({ hasText: 'Tasarım' });
		await expect(card.locator('.tile')).toHaveCount(4);
		await card.getByRole('link', { name: 'Tasarım' }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'Tasarım' })).toBeVisible();
		await expect(page.locator('.section-head')).toContainText('6');

		await open(page, '/admin/sections');
		const row = page.locator('tr').filter({ hasText: '/tasarim' });
		await row.getByRole('button', { name: /Düzenle/ }).click();
		const dialog = page.locator('dialog:modal');
		await dialog.getByRole('radio', { name: '3. renk', exact: true }).check();
		await dialog.getByRole('radio', { name: 'Palet', exact: true }).check();
		await dialog.getByRole('button', { name: 'Değişiklikleri kaydet' }).click();
		await expect(dialog).toHaveCount(0);
		const [saved] = await testDb
			.select({ tone: schema.sections.tone, icon: schema.sections.icon })
			.from(schema.sections)
			.where(eq(schema.sections.slug, 'tasarim'));
		expect(saved).toEqual({ tone: 3, icon: 'palette' });
	});

	test("a link's page leads on to related links and shows its picture larger", async ({
		page,
		context
	}) => {
		const { resourceIds } = await seed(context, 8);
		await open(page, `/resources/${resourceIds[0]}`);
		const related = page.getByRole('region', { name: 'Aynı bölümlerden' });
		await expect(related.getByRole('listitem')).toHaveCount(4);
		await expect(related).not.toContainText('İçerik yazısı 0');
		// Every other link of the site is newer than the limit or already in the row above.
		await expect(page.getByRole('region', { name: /cift\.example/ })).toContainText(
			'İçerik yazısı 6'
		);

		const enlarge = page.getByRole('button', { name: 'Resmi büyüt' });
		await enlarge.focus();
		await page.keyboard.press('Enter');
		const zoom = page.getByRole('dialog', { name: 'İçerik yazısı 0' });
		await expect(zoom).toBeVisible();
		await page.keyboard.press('Escape');
		await expect(zoom).toBeHidden();
		await expect(enlarge).toBeFocused();

		await related.getByRole('link', { name: 'İçerik yazısı 1' }).click();
		await expect(page.getByRole('heading', { level: 1, name: 'İçerik yazısı 1' })).toBeVisible();
	});

	test('a right click on a card opens its menu; a like in the reading pane reaches the card', async ({
		page,
		context
	}) => {
		await seed(context, 4);
		await open(page, '/');
		await expect(page.locator('html[data-entered]')).toHaveCount(1);
		const card = page.locator('article.share-card').nth(1);
		await card.evaluate((element) => element.scrollIntoView({ block: 'center' }));
		const box = await card.boundingBox();
		if (!box) throw new Error('The card is not on the screen.');
		// The free space of the row of actions, beside its links and buttons.
		const at = { x: box.x + box.width / 2, y: box.y + box.height - 8 };
		await page.mouse.click(at.x, at.y, { button: 'right' });
		const menu = card.locator('[popover]:popover-open');
		await expect(menu).toBeVisible();
		await menu.evaluate((panel) =>
			Promise.all(panel.getAnimations().map(({ finished }) => finished))
		);
		const placed = await menu.boundingBox();
		expect(Math.abs((placed?.x ?? 0) - at.x)).toBeLessThan(4);

		await menu.getByRole('link', { name: /^Önizle —/ }).click();
		const pane = page.locator('dialog.side-peek-dialog');
		await expect(pane).toHaveClass(/is-docked/);
		await pane.getByRole('button', { name: /beğeni/ }).click();
		await expect(card.locator('.like-button')).toHaveAttribute('aria-pressed', 'true');
		await expect(card.locator('.like-button')).toHaveAccessibleName(/^1 beğeni/);
	});

	test('three pages load ahead of the reader, then the button loads and moves focus', async ({
		page,
		context
	}) => {
		await seed(context, 128);
		await open(page, '/');
		const cards = page.locator('article.share-card');
		await expect(cards).toHaveCount(25);
		for (const count of [50, 75, 100]) {
			await expect
				.poll(async () => {
					await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
					return cards.count();
				})
				.toBeGreaterThanOrEqual(count);
		}
		await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
		// Nothing more comes by itself.
		await page.waitForTimeout(600);
		await expect(cards).toHaveCount(100);
		const more = page.getByRole('link', { name: 'Daha fazla yükle' });
		await more.focus();
		await page.keyboard.press('Enter');
		await expect(cards).toHaveCount(125);
		await expect(cards.nth(100)).toBeFocused();
	});

	test('the search page offers sections, sites and the last searches', async ({
		page,
		context
	}) => {
		await seed(context, 6);
		await open(page, '/search');
		const main = page.locator('#main-content');
		await expect(main.getByRole('region', { name: 'Bölümler' }).getByRole('link')).toHaveCount(2);
		await expect(main.getByRole('region', { name: 'Son aramalar' })).toHaveCount(0);
		await main
			.getByRole('region', { name: 'Popüler siteler' })
			.getByRole('link', { name: /cift\.example/ })
			.click();
		await expect(page.locator('.search-summary')).toContainText('sonuç bulundu');

		await open(page, '/search');
		const recent = main.getByRole('region', { name: 'Son aramalar' });
		await expect(recent.getByRole('link')).toHaveText(['cift.example']);
		await recent.getByRole('button', { name: 'Son aramaları temizle' }).click();
		await expect(recent).toHaveCount(0);
	});

	test('@mobile sections, a link page, picks and search fit a small screen', async ({
		page,
		context
	}) => {
		const { resourceIds } = await seed(context, 8);
		await testDb.insert(schema.curatorPicks).values({
			resourceId: resourceIds[0],
			curatorId: (await testDb.select({ id: users.id }).from(users))[0].id,
			note: 'Önce bunu oku.'
		});
		for (const path of ['/sections', `/resources/${resourceIds[0]}`, '/picks', '/search']) {
			await open(page, path, 360, 740);
			const overflow = await page.evaluate(
				() => document.documentElement.scrollWidth - document.documentElement.clientWidth
			);
			expect(overflow, path).toBeLessThanOrEqual(0);
		}
	});
});
