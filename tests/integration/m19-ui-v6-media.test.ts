import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { eq } from 'drizzle-orm';
import sharp from 'sharp';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import {
	canonicalResources,
	linkShares,
	mediaAssets,
	siteIcons,
	users
} from '../../src/lib/server/db/schema';
import { _loadFeedPage } from '../../src/routes/(app)/+page.server';
import { backfillMediaColours } from '../../src/lib/server/media/backfill';
import { refreshRepoOwnerIcon, refreshSiteIcon } from '../../src/lib/server/media/site-icons';
import {
	AVATAR_SHAPE,
	cleanupOrphanMediaAssets,
	decrementMediaAssetRefInTx,
	processAndWriteThumbnailToDisk,
	resolveMediaVariantPath,
	upsertAndIncrementMediaAssetInTx,
	type StoredThumbnailAsset
} from '../../src/lib/server/media/storage';
import { GET as mediaThumbnailGet } from '../../src/routes/media/thumbnails/[assetKey]/+server';
import { closeTestDb, migrateTestDb, resetTestDb, testDb } from '../setup/db';

/** The disk guard is covered in m4; here it must never skip a write on a nearly full dev disk. */
const NO_DISK_GUARD = { minFreeBytes: 0, minFreeRatio: 0 };

async function solidImage(width: number, height: number, rgb: [number, number, number]) {
	return sharp({
		create: { width, height, channels: 3, background: { r: rgb[0], g: rgb[1], b: rgb[2] } }
	})
		.png()
		.toBuffer();
}

async function storeAsset(bytes: Buffer, storageDir: string, shape?: typeof AVATAR_SHAPE) {
	const written = await processAndWriteThumbnailToDisk(
		bytes,
		{ storageDir, ...NO_DISK_GUARD },
		shape
	);
	if (written.status !== 'stored') throw new Error('expected the image to be stored');
	await testDb.transaction((tx) => upsertAndIncrementMediaAssetInTx(tx, written.asset));
	return written.asset;
}

/** Lossy WebP shifts a solid colour by a step or two. */
function expectNearHex(actual: string | null | undefined, expected: string) {
	expect(actual).toMatch(/^#[0-9a-f]{6}$/);
	for (let i = 1; i < 7; i += 2) {
		const delta =
			Number.parseInt(actual!.slice(i, i + 2), 16) - Number.parseInt(expected.slice(i, i + 2), 16);
		expect(Math.abs(delta)).toBeLessThanOrEqual(3);
	}
}

function getMedia(assetKey: string, query = '', headers: HeadersInit = {}) {
	const url = new URL(`http://izgah.test/media/thumbnails/${assetKey}${query}`);
	return mediaThumbnailGet({
		locals: { user: { id: 'viewer' }, requestId: 'req_test' },
		params: { assetKey },
		request: new Request(url, { headers }),
		url
	} as unknown as Parameters<typeof mediaThumbnailGet>[0]);
}

describe('UI v6 media pipeline (izgah-ui-v6.md §1, §2, §9)', () => {
	let mediaDir = '';
	let previousDir: string | undefined;

	beforeAll(async () => {
		await migrateTestDb();
		mediaDir = fs.mkdtempSync(path.join(os.tmpdir(), 'izgah-v6-media-'));
		previousDir = process.env.MEDIA_STORAGE_DIR;
		process.env.MEDIA_STORAGE_DIR = mediaDir;
	});

	beforeEach(async () => {
		await resetTestDb();
	});

	afterAll(async () => {
		if (previousDir === undefined) delete process.env.MEDIA_STORAGE_DIR;
		else process.env.MEDIA_STORAGE_DIR = previousDir;
		fs.rmSync(mediaDir, { recursive: true, force: true });
		await closeTestDb();
	});

	it('stores colour, a blurred placeholder and narrower copies for a large preview', async () => {
		const asset = await storeAsset(await solidImage(1200, 630, [30, 90, 200]), mediaDir);

		expectNearHex(asset.placeholder, '#1e5ac8');
		expect(asset.accent).not.toBeNull();
		expect(asset.lqip).toMatch(/^data:image\/webp;base64,/);
		expect(asset.variants?.map((variant) => variant.width)).toEqual([320, 640, 960]);
		for (const variant of asset.variants ?? []) {
			expect(fs.existsSync(variant.filePath)).toBe(true);
			expect((await sharp(variant.filePath).metadata()).width).toBe(variant.width);
		}

		const [row] = await testDb
			.select()
			.from(mediaAssets)
			.where(eq(mediaAssets.assetKey, asset.assetKey));
		expect(row).toMatchObject({
			placeholder: asset.placeholder,
			accentHue: asset.accent!.hue,
			accentChroma: asset.accent!.chroma,
			lqip: asset.lqip,
			variantWidths: [320, 640, 960]
		});
	});

	it('gives small and square images only a colour', async () => {
		const small = await storeAsset(await solidImage(500, 260, [200, 120, 20]), mediaDir);
		expect(small.lqip).toMatch(/^data:image\/webp;base64,/);
		expect(small.variants?.map((variant) => variant.width)).toEqual([320]);

		const avatar = await storeAsset(
			await solidImage(400, 400, [120, 120, 120]),
			mediaDir,
			AVATAR_SHAPE
		);
		expectNearHex(avatar.placeholder, '#787878');
		expect(avatar).toMatchObject({ accent: null, lqip: null });
		expect(avatar.variants).toEqual([]);
	});

	it('serves listed widths with a strong ETag and answers 304 to a matching If-None-Match', async () => {
		const wide = await storeAsset(await solidImage(1200, 630, [10, 160, 90]), mediaDir);

		const variant = await getMedia(wide.assetKey, '?w=640');
		expect(variant.status).toBe(200);
		expect(variant.headers.get('etag')).toBe(`"${wide.assetKey}-w640"`);
		const variantBytes = new Uint8Array(await variant.arrayBuffer());
		expect(variantBytes.byteLength).toBe(
			fs.statSync(resolveMediaVariantPath(wide.assetKey, 640, mediaDir)).size
		);

		const original = await getMedia(wide.assetKey);
		expect(original.headers.get('etag')).toBe(`"${wide.assetKey}"`);
		expect(original.headers.get('cache-control')).toBe('private, max-age=86400, immutable');

		const notModified = await getMedia(wide.assetKey, '?w=640', {
			'If-None-Match': `W/"other", "${wide.assetKey}-w640"`
		});
		expect(notModified.status).toBe(304);
		expect(await notModified.text()).toBe('');

		expect((await getMedia(wide.assetKey, '?w=500')).status).toBe(400);
		expect((await getMedia(wide.assetKey, '?w=abc')).status).toBe(400);

		const narrow = await storeAsset(await solidImage(800, 420, [10, 160, 90]), mediaDir);
		const fallback = await getMedia(narrow.assetKey, '?w=960');
		expect(fallback.status).toBe(200);
		expect(fallback.headers.get('etag')).toBe(`"${narrow.assetKey}"`);
	});

	it('removes narrower copies together with an orphaned image', async () => {
		const asset = await storeAsset(await solidImage(1200, 630, [180, 40, 120]), mediaDir);
		await testDb.transaction((tx) => decrementMediaAssetRefInTx(tx, asset.assetKey));

		const result = await cleanupOrphanMediaAssets({
			olderThanMs: 0,
			storageDir: mediaDir,
			now: new Date(Date.now() + 1000)
		});
		expect(result.assetKeys).toContain(asset.assetKey);
		expect(fs.existsSync(asset.filePath)).toBe(false);
		for (const variant of asset.variants ?? []) {
			expect(fs.existsSync(variant.filePath)).toBe(false);
		}
	});

	it('backfills images stored before migration 0005 from disk and can run again', async () => {
		const preview = await storeAsset(await solidImage(1200, 630, [220, 180, 30]), mediaDir);
		const icon = await storeAsset(await solidImage(64, 64, [40, 40, 200]), mediaDir, {
			...AVATAR_SHAPE,
			width: 64,
			height: 64
		});
		const missingKey = 'f'.repeat(64);
		await testDb.insert(mediaAssets).values({
			assetKey: missingKey,
			byteSize: 10,
			width: 10,
			height: 10,
			refCount: 1
		});
		await testDb.insert(canonicalResources).values({
			canonicalUrl: 'https://example.com/backfill',
			domain: 'example.com',
			thumbnailAssetKey: preview.assetKey
		});

		// Forget everything v6 added, as if the rows were written before the migration.
		for (const asset of [preview, icon] as StoredThumbnailAsset[]) {
			for (const variant of asset.variants ?? []) fs.rmSync(variant.filePath);
		}
		await testDb.update(mediaAssets).set({
			placeholder: null,
			accentHue: null,
			accentChroma: null,
			lqip: null,
			variantWidths: []
		});

		const first = await backfillMediaColours({ storageDir: mediaDir, batchSize: 1 });
		expect(first).toEqual({ updated: 2, missing: 1, failed: 0 });

		const rows = await testDb.select().from(mediaAssets);
		const previewRow = rows.find((row) => row.assetKey === preview.assetKey)!;
		const iconRow = rows.find((row) => row.assetKey === icon.assetKey)!;
		expect(previewRow).toMatchObject({
			placeholder: preview.placeholder,
			lqip: preview.lqip,
			variantWidths: [320, 640, 960]
		});
		for (const width of [320, 640, 960] as const) {
			expect(fs.existsSync(resolveMediaVariantPath(preview.assetKey, width, mediaDir))).toBe(true);
		}
		expect(iconRow).toMatchObject({ placeholder: icon.placeholder, lqip: null, variantWidths: [] });

		const second = await backfillMediaColours({ storageDir: mediaDir });
		expect(second).toEqual({ updated: 0, missing: 1, failed: 0 });
	});

	it('sends media, site and reading data with every feed card', async () => {
		const preview = await storeAsset(await solidImage(1200, 630, [30, 90, 200]), mediaDir);
		const icon = await storeAsset(await solidImage(48, 48, [200, 40, 40]), mediaDir, {
			...AVATAR_SHAPE,
			width: 64,
			height: 64,
			withoutEnlargement: true
		});
		const [author] = await testDb
			.insert(users)
			.values({ name: 'Ada', email: 'ada@example.com', role: 'member', isActive: true })
			.returning();
		const [withImage, withoutImage] = await testDb
			.insert(canonicalResources)
			.values([
				{
					canonicalUrl: 'https://news.example.com/a',
					domain: 'news.example.com',
					contentType: 'article',
					unfurlStatus: 'ready',
					thumbnailAssetKey: preview.assetKey,
					contentText: 'x'.repeat(6000)
				},
				{
					canonicalUrl: 'https://plain.example.org/b',
					domain: 'plain.example.org',
					unfurlStatus: 'ready'
				}
			])
			.returning();
		await testDb.insert(siteIcons).values({
			domain: 'news.example.com',
			assetKey: icon.assetKey,
			status: 'ok'
		});
		await testDb.insert(linkShares).values([
			{ resourceId: withImage.id, authorId: author.id, rawUrl: withImage.canonicalUrl },
			{ resourceId: withoutImage.id, authorId: author.id, rawUrl: withoutImage.canonicalUrl }
		]);

		const page = await _loadFeedPage({
			depends: () => {},
			url: new URL('http://izgah.test/'),
			viewerUserId: author.id,
			viewerRole: 'member'
		});
		const byId = new Map(page.items.map((item) => [item.resource.id, item.resource]));

		expect(byId.get(withImage.id)).toMatchObject({
			readingMinutes: 5,
			media: {
				kind: 'cover',
				placeholder: preview.placeholder,
				lqip: preview.lqip,
				accent: { h: preview.accent!.hue, c: preview.accent!.chroma / 1000 },
				variants: [320, 640, 960]
			},
			site: {
				iconKey: icon.assetKey,
				iconPx: 48,
				accent: { h: icon.accent!.hue, c: icon.accent!.chroma / 1000 }
			}
		});
		expect(byId.get(withoutImage.id)).toMatchObject({
			readingMinutes: null,
			media: {
				kind: 'tile-monogram',
				placeholder: null,
				lqip: null,
				accent: null,
				variants: [],
				alt: null
			},
			site: { iconKey: null, iconPx: null, accent: null }
		});
	});

	it('stores a repository owner next to the site icons and adds it to the repo card', async () => {
		const png = await solidImage(160, 160, [230, 80, 40]);
		const requested: string[] = [];
		const options = {
			fetchBytes: async (url: string) => {
				requested.push(url);
				return { status: 200, bytes: png };
			},
			mediaOptions: { storageDir: mediaDir, ...NO_DISK_GUARD }
		};
		expect(await refreshRepoOwnerIcon('https://github.com/Acme/tool', options)).toBe('ok');
		expect(await refreshRepoOwnerIcon('https://github.com/acme/other', options)).toBe('fresh');
		expect(await refreshRepoOwnerIcon('https://example.test/acme/tool', options)).toBeNull();
		expect(requested).toEqual(['https://github.com/Acme.png?size=160']);

		const [author] = await testDb
			.insert(users)
			.values({ name: 'Ada', email: 'ada@example.test' })
			.returning();
		const [repo, article] = await testDb
			.insert(canonicalResources)
			.values([
				{
					canonicalUrl: 'https://github.com/Acme/tool',
					domain: 'github.com',
					contentType: 'repo' as const,
					unfurlStatus: 'ready' as const
				},
				{
					canonicalUrl: 'https://github.com/acme/tool/discussions/1',
					domain: 'github.com',
					contentType: 'web' as const,
					unfurlStatus: 'ready' as const
				}
			])
			.returning();
		await testDb.insert(linkShares).values(
			[repo, article].map((resource) => ({
				resourceId: resource.id,
				authorId: author.id,
				rawUrl: resource.canonicalUrl,
				isFeedVisible: true
			}))
		);
		const page = await _loadFeedPage({
			depends: () => {},
			url: new URL('http://izgah.test/'),
			viewerUserId: author.id,
			viewerRole: 'member'
		});
		const byId = new Map(page.items.map((item) => [item.resource.id, item.resource]));
		const owner = byId.get(repo.id)?.owner;
		expect(owner).toMatchObject({ iconKey: expect.any(String), iconPx: 128 });
		// An orange.
		expect(owner?.accent?.h).toBeGreaterThan(25);
		expect(owner?.accent?.h).toBeLessThan(50);
		expect(byId.get(article.id)?.owner).toBeNull();
	});

	it('looks for icon candidates only when the stored icon is stale', async () => {
		const png = await solidImage(48, 48, [20, 140, 220]);
		let finderCalls = 0;
		const finder = async () => {
			finderCalls++;
			return ['https://api.example.test/apple-touch-icon.png'];
		};
		const options = {
			fetchBytes: async () => ({ status: 200, bytes: new Uint8Array(png) }),
			mediaOptions: { storageDir: mediaDir, ...NO_DISK_GUARD }
		};

		expect(await refreshSiteIcon('api.example.test', finder, options)).toBe('ok');
		expect(await refreshSiteIcon('api.example.test', finder, options)).toBe('fresh');
		expect(finderCalls).toBe(1);

		const [row] = await testDb
			.select({ width: mediaAssets.width, accentHue: mediaAssets.accentHue })
			.from(siteIcons)
			.innerJoin(mediaAssets, eq(mediaAssets.assetKey, siteIcons.assetKey))
			.where(eq(siteIcons.domain, 'api.example.test'));
		expect(row.width).toBe(48);
		expect(row.accentHue).not.toBeNull();
	});
});
