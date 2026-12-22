import crypto from 'node:crypto';
import { expect, test, type BrowserContext, type Page } from '@playwright/test';
import { makeSignature } from 'better-auth/crypto';
import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from '../../src/lib/server/db/schema';
import {
	canonicalResources,
	curatorPicks,
	linkShares,
	sessions,
	users
} from '../../src/lib/server/db/schema';
import { assertTestDatabaseUrl, migrateTestDb } from '../setup/db';

const AUTH_SECRET = process.env.BETTER_AUTH_SECRET ?? 'test-only-secret-key-at-least-32-chars!!';
const DAY_MS = 24 * 60 * 60 * 1000;

/**
 * The home page's living board (docs/designs/izgah-ui-v6.md §18): the picks deck, the week, the side
 * column next to the reading pane, and motion that stays out of the way.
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

/** Twelve links over the last three days; the three newest are curator picks. */
async function seedBoard(context: BrowserContext): Promise<void> {
	const [user] = await testDb
		.insert(users)
		.values({
			name: 'Pano Yöneticisi',
			email: 'pano@izgah.test',
			emailVerified: true,
			role: 'admin',
			isActive: true,
			authVersion: 1
		})
		.returning({ id: users.id });
	for (let index = 0; index < 12; index += 1) {
		const url = `https://pano.example/yazi-${index}`;
		const createdAt = new Date(Date.now() - Math.floor(index / 4) * DAY_MS - index * 1000);
		const [resource] = await testDb
			.insert(canonicalResources)
			.values({
				canonicalUrl: url,
				domain: 'pano.example',
				unfurlStatus: 'ready',
				title: `Pano yazısı ${index}`
			})
			.returning({ id: canonicalResources.id });
		await testDb.insert(linkShares).values({
			resourceId: resource.id,
			authorId: user.id,
			rawUrl: url,
			isFeedVisible: true,
			sourceChannel: 'web',
			createdAt
		});
		if (index < 3) {
			await testDb.insert(curatorPicks).values({
				resourceId: resource.id,
				curatorId: user.id,
				note: `Seçki notu ${index}`,
				createdAt
			});
		}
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
	// Playwright scrolls the page while it waits for a control that still moves with the entrance.
	await expect(page.locator('html[data-entered]')).toHaveCount(1);
}

test.describe('Living board (docs/designs/izgah-ui-v6.md §18)', () => {
	test.beforeAll(async () => {
		await migrateTestDb();
	});

	test.beforeEach(async () => {
		await resetTestDb();
	});

	test.afterAll(async () => {
		await localSql.end({ timeout: 5 });
	});

	test('the picks deck moves with its buttons and the arrow keys, never by itself', async ({
		page,
		context
	}) => {
		await seedBoard(context);
		await openHome(page, 1280, 900);
		const deck = page.getByRole('region', { name: 'Kuratör seçimleri' });
		const current = deck.locator('.deck-marker[aria-current="true"]');
		await expect(current).toHaveAccessibleName('1 / 3');
		await expect(deck.getByRole('button', { name: 'Önceki iz' })).toHaveAttribute(
			'aria-disabled',
			'true'
		);

		await deck.getByRole('button', { name: 'Sonraki iz' }).click();
		await expect(current).toHaveAccessibleName('2 / 3');
		await expect(deck.getByText('Seçki notu 1')).toBeInViewport();

		await deck.getByRole('button', { name: 'Sonraki iz' }).press('ArrowRight');
		await expect(current).toHaveAccessibleName('3 / 3');
		await page.keyboard.press('ArrowLeft');
		await expect(current).toHaveAccessibleName('2 / 3');

		// Back from a pick's page finds the deck at that pick.
		await page.waitForTimeout(500);
		await deck.locator('.deck-slide.is-active .deck-cover a').click();
		await expect(page.locator('#main-content h1')).toHaveText('Pano yazısı 1');
		await page.goBack();
		await expect(current).toHaveAccessibleName('2 / 3');
		await expect(deck.getByText('Seçki notu 1')).toBeInViewport();
	});

	test('a day of the week leads to its heading in the feed', async ({ page, context }) => {
		await seedBoard(context);
		await openHome(page, 1280, 900);
		const days = page.locator('.week-days a');
		await expect(days).toHaveCount(3);
		await days.first().click();
		const heading = page.locator('h2.day-heading').last();
		await expect(heading).toBeFocused();
		await expect(heading).toBeInViewport();
	});

	test('the side column makes room for the reading pane and comes back', async ({
		page,
		context
	}) => {
		await seedBoard(context);
		await openHome(page, 1440, 900);
		const side = page.getByRole('complementary', { name: 'Ekibin haftası' });
		const card = page.locator('article.share-card').first();
		await expect(side).toBeVisible();
		const [sideBox, cardBox] = [await side.boundingBox(), await card.boundingBox()];
		expect(sideBox && cardBox && sideBox.x >= cardBox.x + cardBox.width).toBe(true);

		await card.getByRole('button', { name: 'Paylaşım işlemleri' }).click();
		// A click on a menu that still opens makes Playwright scroll the page, which closes the menu.
		await card
			.locator('[popover]:popover-open')
			.evaluate((menu) => Promise.all(menu.getAnimations().map(({ finished }) => finished)));
		await card.getByRole('link', { name: /^Önizle —/ }).click();
		await expect(page.locator('dialog.side-peek-dialog.is-docked')).toBeVisible();
		await expect(side).toBeHidden();
		await page.keyboard.press('Escape');
		await expect(side).toBeVisible();
	});

	test('Back returns to the same place without playing the entrance again', async ({
		page,
		context
	}) => {
		await seedBoard(context);
		await openHome(page, 1280, 900);
		const card = page.locator('article.share-card').nth(6);
		await card.evaluate((element) => element.scrollIntoView({ block: 'center' }));
		// Days render as they come near (content-visibility), so the place settles over a few frames.
		await page.waitForTimeout(400);
		const before = await page.evaluate(() => Math.round(scrollY));
		expect(before).toBeGreaterThan(300);
		await card.locator('[data-shortcut="comments"]').click();
		await expect(page.locator('#main-content h1')).toHaveText('Pano yazısı 6');

		await page.goBack();
		await expect(page.locator('.deck')).toHaveCount(1);
		await expect(page.locator('html[data-entered]')).toHaveCount(1);
		await expect
			.poll(async () => Math.abs((await page.evaluate(() => scrollY)) - before))
			.toBeLessThan(60);
		await expect(page.locator('html[data-vt]')).toHaveCount(0);
	});

	test('reduced motion: nothing moves on the board or between pages', async ({ browser }) => {
		const context = await browser.newContext({ reducedMotion: 'reduce' });
		await seedBoard(context);
		const page = await context.newPage();
		await page.addInitScript(() => {
			const seen: string[] = [];
			Object.assign(window, { __animated: seen });
			document.addEventListener(
				'animationstart',
				(event) => seen.push((event as AnimationEvent).animationName),
				true
			);
		});
		await openHome(page, 1280, 900);
		await page.mouse.wheel(0, 700);
		await page.waitForTimeout(300);
		const running = () =>
			page.evaluate(() => ({
				started: (window as unknown as { __animated: string[] }).__animated,
				now: document
					.getAnimations()
					.filter((animation) => Number(animation.effect?.getComputedTiming().duration) > 1)
					.map((animation) => (animation as CSSAnimation).animationName ?? 'script')
			}));
		expect(await running()).toEqual({ started: [], now: [] });

		await page.locator('article.share-card [data-shortcut="comments"]').first().click();
		await expect(page.locator('#comments')).toBeFocused();
		await expect(page.locator('html[data-vt]')).toHaveCount(0);
		await context.close();
	});
});
