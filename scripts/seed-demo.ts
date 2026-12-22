/**
 * Realistic demo data for local development and screenshots (docs/designs/izgah-ui-v6.md §14, M1):
 * members with portraits, sections, about thirty-five links over eleven days with notes, comments,
 * likes and pictures of every kind, and five curator picks.
 *
 * Usage: pnpm seed:demo [--live]
 *
 * Pictures are drawn by the script (`demo/art.ts`). With --live it fetches the real previews and
 * icons of the links instead, for local use only.
 *
 * Only runs against a database on localhost and never with NODE_ENV=production. Every row it writes
 * has an id starting with "seed-"; running it again replaces those rows, including everything members
 * added to the demo links, and leaves everything else alone.
 */
import { eq, inArray, like, or } from 'drizzle-orm';
import sharp from 'sharp';
import { closeDb, db } from '#lib/server/db/client.ts';
import {
	canonicalResources,
	curatorPicks,
	linkShareSections,
	linkShares,
	notifications,
	resourceComments,
	resourceLikes,
	sections,
	siteIcons,
	users
} from '#lib/server/db/schema.ts';
import { env } from '#lib/server/env.ts';
import { canonicalizeUrl } from '#lib/server/links/canonicalize.ts';
import { setUserAvatar } from '#lib/server/media/avatars.ts';
import {
	decrementMediaAssetRefInTx,
	OWNER_ICON_SHAPE,
	processAndWriteThumbnailToDisk,
	SITE_ICON_SHAPE,
	upsertAndIncrementMediaAssetInTx,
	type ImageShape,
	type StoredThumbnailAsset
} from '#lib/server/media/storage.ts';
import { refreshLinkIcons } from '#lib/server/unfurl/link-icons.ts';
import { drawCover, drawOwnerIcon, drawPortrait, drawSiteIcon } from './demo/art.ts';
import {
	MEMBERS,
	PICKS,
	SECTIONS,
	SHARES,
	type DemoShare,
	type MemberKey,
	type SectionKey
} from './demo/content.ts';
import { fetchLivePreview, mapLimited, type LivePreview } from './demo/live.ts';

const PREFIX = 'seed-';
/** Marks icons this script drew, so the next run can remove them. */
const DRAWN_ICON_SOURCE = 'seed:demo';
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const CHARS_PER_MINUTE = 1200;

function assertLocalDatabase(): void {
	if (process.env.NODE_ENV === 'production') {
		throw new Error('seed-demo refuses to run with NODE_ENV=production.');
	}
	const url = process.env.DATABASE_URL ?? '';
	const host = URL.canParse(url) ? new URL(url).hostname : '';
	if (!['localhost', '127.0.0.1', '::1', '[::1]'].includes(host)) {
		throw new Error(`seed-demo only runs against a local database (DATABASE_URL host: "${host}").`);
	}
}

/** Small deterministic PRNG so every run produces the same data. */
function prng(seed: number): () => number {
	let state = seed >>> 0;
	return () => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return state / 2 ** 32;
	};
}

/** Midnight of the current day in the instance's time zone. */
function startOfToday(now: number): number {
	const parts = new Intl.DateTimeFormat('en-GB', {
		timeZone: env.APP_TIME_ZONE,
		hour: '2-digit',
		minute: '2-digit',
		second: '2-digit',
		hourCycle: 'h23'
	}).formatToParts(now);
	const value = (type: string) => Number(parts.find((part) => part.type === type)?.value ?? 0);
	return now - (value('hour') * 3600 + value('minute') * 60 + value('second')) * 1000;
}

async function removePreviousSeed(): Promise<void> {
	await db.transaction(async (tx) => {
		const oldResources = await tx
			.select({ key: canonicalResources.thumbnailAssetKey })
			.from(canonicalResources)
			.where(like(canonicalResources.id, `${PREFIX}%`));
		const oldIcons = await tx
			.select({ key: siteIcons.assetKey })
			.from(siteIcons)
			.where(eq(siteIcons.sourceUrl, DRAWN_ICON_SOURCE));
		for (const { key } of [...oldResources, ...oldIcons]) {
			if (key) await decrementMediaAssetRefInTx(tx, key);
		}
		await tx.delete(siteIcons).where(eq(siteIcons.sourceUrl, DRAWN_ICON_SOURCE));
		// Shares, sections of shares, comments, likes, picks and notifications go with the resource.
		await tx.delete(canonicalResources).where(like(canonicalResources.id, `${PREFIX}%`));
	});
}

async function ensureMembers(): Promise<Record<MemberKey, string>> {
	const ids = {} as Record<MemberKey, string>;
	for (const { key, name, role, photo } of MEMBERS) {
		const email = `${key}@demo.test`;
		const [existing] = await db
			.select({ id: users.id })
			.from(users)
			.where(eq(users.email, email))
			.limit(1);
		const id = existing?.id ?? `${PREFIX}user-${key}`;
		if (!existing) {
			await db.insert(users).values({ id, name, email, role, isActive: true });
		} else if (id.startsWith(PREFIX)) {
			await db.update(users).set({ name, role }).where(eq(users.id, id));
		}
		if (photo) await setUserAvatar(id, await drawPortrait(name));
		ids[key] = id;
	}
	return ids;
}

async function ensureSections(createdById: string): Promise<Record<SectionKey, string>> {
	const ids = {} as Record<SectionKey, string>;
	for (const [sortOrder, { slug, name, description, tone, icon }] of SECTIONS.entries()) {
		const [existing] = await db
			.select({ id: sections.id })
			.from(sections)
			.where(or(eq(sections.slug, slug), eq(sections.name, name)))
			.limit(1);
		const id = existing?.id ?? `${PREFIX}section-${slug}`;
		if (!existing) {
			await db
				.insert(sections)
				.values({ id, slug, name, description, tone, icon, sortOrder, createdById });
		} else if (id.startsWith(PREFIX)) {
			await db.update(sections).set({ tone, icon }).where(eq(sections.id, id));
		}
		ids[slug] = id;
	}
	return ids;
}

async function store(png: Buffer, shape?: ImageShape): Promise<StoredThumbnailAsset | null> {
	const written = await processAndWriteThumbnailToDisk(png, {}, shape);
	return written.status === 'stored' ? written.asset : null;
}

/** The drawn site icon, and for a repository its owner's, under the keys the app looks them up by. */
async function writeDrawnIcons(links: { domain: string; share: DemoShare }[]): Promise<void> {
	const icons = new Map<string, { png: () => Promise<Buffer>; shape: ImageShape }>();
	for (const { domain, share } of links) {
		icons.set(domain, { png: () => drawSiteIcon(domain), shape: SITE_ICON_SHAPE });
		if (share.type === 'repo') {
			const owner = new URL(share.url).pathname.split('/')[1]!.toLowerCase();
			icons.set(`${domain}/${owner}`, {
				png: () => drawOwnerIcon(owner),
				shape: OWNER_ICON_SHAPE
			});
		}
	}
	for (const [domain, { png, shape }] of icons) {
		const asset = await store(await png(), shape);
		if (!asset) continue;
		await db.transaction(async (tx) => {
			const inserted = await tx
				.insert(siteIcons)
				.values({ domain, status: 'ok', sourceUrl: DRAWN_ICON_SOURCE })
				.onConflictDoNothing()
				.returning({ domain: siteIcons.domain });
			// A real icon that is already there stays.
			if (inserted.length === 0) return;
			await upsertAndIncrementMediaAssetInTx(tx, asset);
			await tx
				.update(siteIcons)
				.set({ assetKey: asset.assetKey })
				.where(eq(siteIcons.domain, domain));
		});
	}
}

/** Stand-in page text: long enough for the reading time, made of the link's own words. */
function pageText(share: DemoShare): string | null {
	if (!share.minutes) return null;
	const paragraph = `${share.title}. ${share.description} `;
	return paragraph
		.repeat(Math.ceil((share.minutes * CHARS_PER_MINUTE) / paragraph.length))
		.slice(0, share.minutes * CHARS_PER_MINUTE)
		.trim();
}

async function main(): Promise<void> {
	const live = process.argv.includes('--live');
	assertLocalDatabase();
	// The app never decodes SVG; this script draws its own.
	sharp.unblock({ operation: ['VipsForeignLoadSvgBuffer'] });

	await removePreviousSeed();
	const members = await ensureMembers();
	const sectionIds = await ensureSections(members.maya);
	const random = prng(2026);
	const now = Date.now();
	const midnight = startOfToday(now);
	const at = (day: number, hour: number) =>
		day === 0 ? midnight + (hour / 24) * (now - midnight) : midnight - day * DAY + hour * HOUR;

	const links = SHARES.map((share, index) => ({
		share,
		id: `${PREFIX}resource-${index + 1}`,
		shareId: `${PREFIX}share-${index + 1}`,
		...canonicalizeUrl(share.url)
	}));
	// Skip links somebody already shared outside the demo.
	const taken = new Set(
		(
			await db
				.select({ url: canonicalResources.canonicalUrl })
				.from(canonicalResources)
				.where(
					inArray(
						canonicalResources.canonicalUrl,
						links.map((link) => link.canonicalUrl)
					)
				)
		).map((row) => row.url)
	);
	const wanted = links.filter((link) => !taken.has(link.canonicalUrl));

	const previews = await mapLimited(
		wanted,
		live ? 6 : 1,
		async ({ share }): Promise<LivePreview | null> => {
			if (!live) return null;
			const preview = await fetchLivePreview(share);
			if (typeof preview === 'string') {
				console.warn(`seed-demo: no live preview for ${share.url}: ${preview}`);
				return null;
			}
			if (preview.problem) {
				console.warn(`seed-demo: no live picture for ${share.url}: ${preview.problem}`);
			}
			return preview;
		}
	);

	const ids = new Map<string, string>();
	for (const [index, { share, id, shareId, canonicalUrl, domain }] of wanted.entries()) {
		const preview = previews[index] ?? null;
		const metadata = preview?.metadata;
		const drawn = !preview && share.art;
		const asset = drawn
			? await store(
					await drawCover(drawn, { seed: share.url, title: share.title, siteName: share.siteName })
				)
			: (preview?.asset ?? null);

		const createdAt = new Date(at(share.day, share.hour));
		const age = now - createdAt.getTime();
		const likers = MEMBERS.map((member) => ({ key: member.key, order: random() }))
			.filter(({ key }) => key !== share.author)
			.sort((a, b) => a.order - b.order)
			.slice(0, share.likes);
		const comments = share.comments ?? [];
		const commentGap = Math.min(47 * 60_000, age / (comments.length + 1));
		const meta = { ...share.meta, ...metadata?.providerMeta };

		await db.transaction(async (tx) => {
			if (asset) await upsertAndIncrementMediaAssetInTx(tx, asset);
			await tx.insert(canonicalResources).values({
				id,
				canonicalUrl,
				domain,
				contentType: share.type,
				unfurlStatus: 'ready',
				// Without an API token GitHub only gives its page title ("GitHub - owner/name: …").
				title: (share.type === 'repo' ? null : metadata?.title) ?? share.title,
				description: (share.type === 'repo' ? null : metadata?.description) ?? share.description,
				siteName: metadata?.siteName ?? share.siteName,
				providerMeta: Object.keys(meta).length > 0 ? meta : null,
				contentText: metadata?.contentText ?? pageText(share),
				thumbnailAssetKey: asset?.assetKey ?? null,
				likeCount: likers.length,
				commentCount: comments.length,
				createdAt,
				updatedAt: createdAt
			});
			await tx.insert(linkShares).values({
				id: shareId,
				resourceId: id,
				authorId: members[share.author],
				rawUrl: share.url,
				note: share.note ?? null,
				isFeedVisible: true,
				createdAt,
				updatedAt: createdAt
			});
			if (share.sections.length > 0) {
				await tx
					.insert(linkShareSections)
					.values(share.sections.map((section) => ({ shareId, sectionId: sectionIds[section] })));
			}
			const notify = async (
				kind: 'like' | 'comment',
				actor: MemberKey,
				to: Iterable<MemberKey>,
				createdAt: Date,
				commentId?: string
			) => {
				const rows = [...to]
					.filter((key) => key !== actor)
					.map((key) => ({
						recipientUserId: members[key],
						actorUserId: members[actor],
						resourceId: id,
						commentId,
						kind,
						createdAt,
						// Yesterday's have been read, today's are new.
						readAt: createdAt.getTime() < midnight ? new Date(createdAt.getTime() + HOUR) : null
					}));
				if (rows.length > 0) await tx.insert(notifications).values(rows);
			};
			const involved = new Set([share.author]);
			for (const [i, [author, body]] of comments.entries()) {
				const commentedAt = new Date(createdAt.getTime() + (i + 1) * commentGap);
				const commentId = `${PREFIX}comment-${id.slice(`${PREFIX}resource-`.length)}-${i + 1}`;
				await tx.insert(resourceComments).values({
					id: commentId,
					resourceId: id,
					authorId: members[author],
					body,
					createdAt: commentedAt,
					updatedAt: commentedAt
				});
				await notify('comment', author, involved, commentedAt, commentId);
				involved.add(author);
			}
			for (const { key } of likers) {
				const likedAt = new Date(createdAt.getTime() + random() ** 2 * Math.min(age, 2 * DAY));
				await tx
					.insert(resourceLikes)
					.values({ resourceId: id, userId: members[key], createdAt: likedAt });
				await notify('like', key, [share.author], likedAt);
			}
		});
		ids.set(share.url, id);
	}

	for (const [index, pick] of PICKS.entries()) {
		const resourceId = ids.get(pick.url);
		if (!resourceId) continue;
		const pickedAt = new Date(at(pick.day, pick.hour));
		await db.insert(curatorPicks).values({
			id: `${PREFIX}pick-${index + 1}`,
			resourceId,
			curatorId: members[pick.curator],
			note: pick.note,
			createdAt: pickedAt,
			updatedAt: pickedAt
		});
	}

	if (live) {
		// One link per site: the icons of a site are fetched once.
		const bySite = new Map(
			wanted.map((link, index) => [
				link.share.type === 'repo' ? link.canonicalUrl : link.domain,
				{ ...link, candidates: previews[index]?.metadata.iconCandidates }
			])
		);
		await mapLimited([...bySite.values()], 1, (link) => refreshLinkIcons(link, link.candidates));
	} else {
		await writeDrawnIcons(wanted);
	}

	console.log(
		`seed-demo: wrote ${wanted.length} links and ${PICKS.length} picks${live ? ' with live previews' : ''}${taken.size > 0 ? `; ${taken.size} links were already shared` : ''}.`
	);
}

main()
	.catch((error: unknown) => {
		console.error(error instanceof Error ? error.message : error);
		process.exitCode = 1;
	})
	.finally(() => closeDb());
