import type { RequestEvent } from '@sveltejs/kit';
import { isActionFailure } from '@sveltejs/kit';
import { eq, sql } from 'drizzle-orm';
import { afterAll, beforeAll, beforeEach, describe, expect, it } from 'vitest';
import { KNOWN_AUDIT_ACTIONS } from '../../src/lib/server/audit';
import { closeDb } from '../../src/lib/server/db/client';
import {
	auditLogs,
	canonicalResources,
	curatorPicks,
	linkShareSections,
	linkShares,
	sections,
	users
} from '../../src/lib/server/db/schema';
import {
	PickServiceError,
	countCuratorPicks,
	getCuratorPickForResource,
	getPickedResourceIds,
	listCuratorPicks,
	removeCuratorPick,
	setCuratorPick
} from '../../src/lib/server/picks/service';
import { MAX_CURATOR_NOTE_LENGTH, PICK_STRIP_SIZE } from '../../src/lib/types/picks';
import { _loadFeedPage, load as loadHome } from '../../src/routes/(app)/+page.server';
import { actions as pickActions } from '../../src/routes/(app)/picks/+page.server';
import { actions as resourceActions } from '../../src/routes/(app)/resources/[id]/+page.server';
import { closeTestDb, migrateTestDb, resetTestDb, testDb, testSql } from '../setup/db';

type Role = 'admin' | 'member';

async function seedUser(name: string, role: Role = 'member') {
	const [user] = await testDb
		.insert(users)
		.values({
			name,
			email: `${name.toLowerCase().replace(/[^a-z]/g, '')}@izgah.test`,
			role,
			isActive: true
		})
		.returning({ id: users.id, name: users.name, role: users.role });
	return user;
}

async function seedResource(options: {
	authorId: string;
	slug: string;
	title?: string | null;
	isFeedVisible?: boolean;
	sectionId?: string;
	createdAtExpr?: ReturnType<typeof sql>;
}) {
	const url = `https://secki.example/${options.slug}`;
	const [resource] = await testDb
		.insert(canonicalResources)
		.values({
			canonicalUrl: url,
			domain: 'secki.example',
			unfurlStatus: 'ready',
			title: options.title === undefined ? `Başlık ${options.slug}` : options.title
		})
		.returning({ id: canonicalResources.id });

	// One transaction: a silent share must have its section by commit (deferred trigger).
	const shareId = await testDb.transaction(async (tx) => {
		const [share] = await tx
			.insert(linkShares)
			.values({
				resourceId: resource.id,
				authorId: options.authorId,
				rawUrl: url,
				isFeedVisible: options.isFeedVisible ?? true,
				sourceChannel: 'web',
				...(options.createdAtExpr ? { createdAt: options.createdAtExpr } : {})
			})
			.returning({ id: linkShares.id });
		if (options.sectionId) {
			await tx
				.insert(linkShareSections)
				.values({ shareId: share.id, sectionId: options.sectionId });
		}
		return share.id;
	});

	return { resourceId: resource.id, shareId };
}

/** Backdates a pick so the archive order is deterministic without sleeping. */
async function backdatePick(resourceId: string, hoursAgo: number) {
	await testDb
		.update(curatorPicks)
		.set({ createdAt: sql`now() - make_interval(hours => ${hoursAgo})` })
		.where(eq(curatorPicks.resourceId, resourceId));
}

function actionEvent(options: {
	url: string;
	user: { id: string; name: string; role: Role };
	body: Record<string, string>;
	params?: Record<string, string>;
	json?: boolean;
}): RequestEvent {
	const url = new URL(options.url, 'http://localhost:3000');
	const body = new FormData();
	for (const [key, value] of Object.entries(options.body)) {
		body.set(key, value);
	}
	return {
		request: new Request(url, {
			method: 'POST',
			body,
			headers: options.json === false ? {} : { 'x-sveltekit-action': 'true' }
		}),
		url,
		params: options.params ?? {},
		locals: {
			requestId: 'req_test_picks',
			user: { ...options.user, email: 'x@izgah.test', authVersion: 1 }
		}
	} as unknown as RequestEvent;
}

async function expectPickError(promise: Promise<unknown>, status: number) {
	const error = await promise.then(
		() => null,
		(reason: unknown) => reason
	);
	expect(error).toBeInstanceOf(PickServiceError);
	expect((error as PickServiceError).status).toBe(status);
	return error as PickServiceError;
}

describe('Curator picks (docs/designs/izgah-curator-picks.md)', () => {
	beforeAll(async () => {
		await migrateTestDb();
	});

	beforeEach(async () => {
		await resetTestDb();
	});

	afterAll(async () => {
		await closeDb();
		await closeTestDb();
	});

	describe('authorization and validation', () => {
		it('lets only admins pick, edit and remove (403 for members)', async () => {
			const admin = await seedUser('Elif', 'admin');
			const member = await seedUser('Mert');
			const { resourceId } = await seedResource({ authorId: member.id, slug: 'yetki' });

			await expectPickError(setCuratorPick({ actor: member, resourceId, note: 'Deneme' }), 403);
			expect(await testDb.select().from(curatorPicks)).toHaveLength(0);

			await setCuratorPick({ actor: admin, resourceId, note: 'Okuyun.' });
			await expectPickError(removeCuratorPick({ actor: member, resourceId }), 403);
			expect(await testDb.select().from(curatorPicks)).toHaveLength(1);
		});

		it('trims the note, stores an empty note as NULL and rejects more than 280 characters', async () => {
			const admin = await seedUser('Elif', 'admin');
			const first = await seedResource({ authorId: admin.id, slug: 'not-bos' });
			const second = await seedResource({ authorId: admin.id, slug: 'not-uzun' });

			await setCuratorPick({ actor: admin, resourceId: first.resourceId, note: '   ' });
			expect((await getCuratorPickForResource(first.resourceId))?.note).toBeNull();

			await setCuratorPick({ actor: admin, resourceId: first.resourceId, note: '  Şart.  ' });
			expect((await getCuratorPickForResource(first.resourceId))?.note).toBe('Şart.');

			// Counted in code points, like PostgreSQL char_length: 280 "ğ" fit, 281 do not.
			await setCuratorPick({
				actor: admin,
				resourceId: second.resourceId,
				note: 'ğ'.repeat(MAX_CURATOR_NOTE_LENGTH)
			});
			const error = await expectPickError(
				setCuratorPick({
					actor: admin,
					resourceId: second.resourceId,
					note: 'ğ'.repeat(MAX_CURATOR_NOTE_LENGTH + 1)
				}),
				422
			);
			expect(error.details?.note?.[0]).toContain('280');
		});

		it('returns 404 for a missing resource, a resource without an active share and a missing pick', async () => {
			const admin = await seedUser('Elif', 'admin');
			const { resourceId, shareId } = await seedResource({ authorId: admin.id, slug: 'silinmis' });
			await testDb
				.update(linkShares)
				.set({ deletedAt: new Date() })
				.where(eq(linkShares.id, shareId));

			await expectPickError(setCuratorPick({ actor: admin, resourceId: 'yok' }), 404);
			await expectPickError(setCuratorPick({ actor: admin, resourceId }), 404);
			await expectPickError(removeCuratorPick({ actor: admin, resourceId }), 404);
		});
	});

	describe('pick lifecycle', () => {
		it('keeps the first curator and pick time when another admin edits the note', async () => {
			const elif = await seedUser('Elif', 'admin');
			const deniz = await seedUser('Deniz', 'admin');
			const { resourceId } = await seedResource({ authorId: elif.id, slug: 'duzenle' });

			const created = await setCuratorPick({ actor: elif, resourceId, note: 'İlk not' });
			expect(created.created).toBe(true);
			await backdatePick(resourceId, 5);
			const before = await getCuratorPickForResource(resourceId);

			const edited = await setCuratorPick({ actor: deniz, resourceId, note: 'Yeni not' });
			expect(edited).toEqual({ pickId: created.pickId, created: false });

			const after = await getCuratorPickForResource(resourceId);
			expect(after).toMatchObject({
				id: created.pickId,
				note: 'Yeni not',
				createdAt: before?.createdAt,
				curator: { id: elif.id, name: 'Elif' }
			});
			expect(await testDb.select().from(curatorPicks)).toHaveLength(1);
		});

		it('removes a pick and writes one audit row per action', async () => {
			const admin = await seedUser('Elif', 'admin');
			const { resourceId } = await seedResource({ authorId: admin.id, slug: 'denetim' });

			await setCuratorPick({ actor: admin, resourceId, note: 'Bir', requestId: 'req_1' });
			await setCuratorPick({ actor: admin, resourceId, note: null, requestId: 'req_2' });
			await removeCuratorPick({ actor: admin, resourceId, requestId: 'req_3' });

			expect(await getCuratorPickForResource(resourceId)).toBeNull();

			const logs = await testDb
				.select({
					action: auditLogs.action,
					actorUserId: auditLogs.actorUserId,
					targetType: auditLogs.targetType,
					targetId: auditLogs.targetId,
					metadata: auditLogs.metadata
				})
				.from(auditLogs)
				.orderBy(auditLogs.createdAt, auditLogs.id);

			expect(logs.map((log) => log.action).sort()).toEqual([
				'admin.curator_pick_note_updated',
				'admin.curator_pick_removed',
				'admin.curator_pick_set'
			]);
			for (const log of logs) {
				expect(log).toMatchObject({
					actorUserId: admin.id,
					targetType: 'resource',
					targetId: resourceId
				});
			}
			// The note text itself is not copied into the audit trail.
			expect(JSON.stringify(logs)).not.toContain('Bir');
		});

		it('keeps the audit_logs action CHECK in step with KNOWN_AUDIT_ACTIONS', async () => {
			const [row] = await testSql<{ definition: string }[]>`
				SELECT pg_get_constraintdef(oid) AS definition
				FROM pg_constraint
				WHERE conname = 'audit_logs_action_known_check'
			`;
			const allowed = [...row.definition.matchAll(/'([a-z_.]+)'/g)].map((match) => match[1]);
			expect(allowed.sort()).toEqual([...KNOWN_AUDIT_ACTIONS].sort());
		});

		it('drops the pick with its resource (ON DELETE CASCADE)', async () => {
			const admin = await seedUser('Elif', 'admin');
			const { resourceId } = await seedResource({ authorId: admin.id, slug: 'cascade' });
			await setCuratorPick({ actor: admin, resourceId });

			await testDb.delete(linkShares).where(eq(linkShares.resourceId, resourceId));
			await testDb.delete(canonicalResources).where(eq(canonicalResources.id, resourceId));

			expect(await testDb.select().from(curatorPicks)).toHaveLength(0);
		});
	});

	describe('visibility', () => {
		it('hides a pick while its resource has no active share and brings it back on a re-share', async () => {
			const admin = await seedUser('Elif', 'admin');
			const member = await seedUser('Mert');
			const kept = await seedResource({ authorId: member.id, slug: 'kalan' });
			const gone = await seedResource({ authorId: member.id, slug: 'giden' });
			await setCuratorPick({ actor: admin, resourceId: kept.resourceId });
			await setCuratorPick({ actor: admin, resourceId: gone.resourceId });
			await backdatePick(kept.resourceId, 2);

			await testDb
				.update(linkShares)
				.set({ deletedAt: new Date() })
				.where(eq(linkShares.id, gone.shareId));

			expect((await listCuratorPicks()).items.map((pick) => pick.resource.id)).toEqual([
				kept.resourceId
			]);
			expect(await countCuratorPicks()).toBe(1);
			expect(await getCuratorPickForResource(gone.resourceId)).toBeNull();
			expect([...(await getPickedResourceIds([kept.resourceId, gone.resourceId]))]).toEqual([
				kept.resourceId
			]);

			await testDb.insert(linkShares).values({
				resourceId: gone.resourceId,
				authorId: admin.id,
				rawUrl: 'https://secki.example/giden',
				sourceChannel: 'web'
			});

			expect(await countCuratorPicks()).toBe(2);
			expect((await getCuratorPickForResource(gone.resourceId))?.curator.id).toBe(admin.id);
		});

		it('lists a silently added resource once it is picked', async () => {
			const admin = await seedUser('Elif', 'admin');
			const [section] = await testDb
				.insert(sections)
				.values({ slug: 'arsiv', name: 'Arşiv', sortOrder: 0, createdById: admin.id })
				.returning({ id: sections.id });
			const silent = await seedResource({
				authorId: admin.id,
				slug: 'sessiz',
				isFeedVisible: false,
				sectionId: section.id
			});

			await setCuratorPick({ actor: admin, resourceId: silent.resourceId, note: 'Kaçmasın.' });

			const page = await listCuratorPicks();
			expect(page.items).toHaveLength(1);
			expect(page.items[0]).toMatchObject({
				note: 'Kaçmasın.',
				sharedBy: 'Elif',
				resource: { id: silent.resourceId, domain: 'secki.example' }
			});
		});

		it('flags picked resources on the feed', async () => {
			const admin = await seedUser('Elif', 'admin');
			const member = await seedUser('Mert');
			const picked = await seedResource({ authorId: member.id, slug: 'secili' });
			const plain = await seedResource({ authorId: member.id, slug: 'duz' });
			await setCuratorPick({ actor: admin, resourceId: picked.resourceId });

			const feed = await _loadFeedPage({
				depends: () => {},
				url: new URL('http://localhost/'),
				viewerUserId: member.id
			});
			const flags = new Map(
				feed.items.map((item) => [item.resource.id, item.resource.isCuratorPick])
			);
			expect(flags.get(picked.resourceId)).toBe(true);
			expect(flags.get(plain.resourceId)).toBe(false);
		});
	});

	describe('archive pagination and numbering', () => {
		it('pages newest first with a keyset cursor and counts down the archive numbers', async () => {
			const admin = await seedUser('Elif', 'admin');
			const member = await seedUser('Mert');
			const resourceIds: string[] = [];
			for (let index = 0; index < 5; index += 1) {
				const { resourceId } = await seedResource({ authorId: member.id, slug: `sayfa-${index}` });
				await setCuratorPick({ actor: admin, resourceId, note: `Not ${index}` });
				// index 0 is the oldest pick, index 4 the newest.
				await backdatePick(resourceId, 50 - index * 10);
				resourceIds.push(resourceId);
			}

			const total = await countCuratorPicks();
			expect(total).toBe(5);

			const first = await listCuratorPicks({ limit: 2 });
			expect(first.items.map((pick) => pick.resource.id)).toEqual([resourceIds[4], resourceIds[3]]);
			expect(first.hasMore).toBe(true);
			expect(first.nextCursor).toEqual(expect.any(String));
			expect(first.items[0].sharedBy).toBe('Mert');

			const second = await listCuratorPicks({ limit: 2, cursor: first.nextCursor });
			expect(second.items.map((pick) => pick.resource.id)).toEqual([
				resourceIds[2],
				resourceIds[1]
			]);
			// The first item of page two is archive number 3 of 5.
			expect(await countCuratorPicks({ cursor: first.nextCursor })).toBe(3);

			const third = await listCuratorPicks({ limit: 2, cursor: second.nextCursor });
			expect(third.items.map((pick) => pick.resource.id)).toEqual([resourceIds[0]]);
			expect(third.hasMore).toBe(false);
			expect(third.nextCursor).toBeNull();
			expect(await countCuratorPicks({ cursor: second.nextCursor })).toBe(1);
		});

		it('ignores a malformed cursor instead of failing', async () => {
			const admin = await seedUser('Elif', 'admin');
			const { resourceId } = await seedResource({ authorId: admin.id, slug: 'imlec' });
			await setCuratorPick({ actor: admin, resourceId });

			const page = await listCuratorPicks({ cursor: 'bozuk-imlec' });
			expect(page.items).toHaveLength(1);
			expect(await countCuratorPicks({ cursor: 'bozuk-imlec' })).toBe(1);
		});
	});

	describe('form actions', () => {
		it('sets, edits and removes a pick through the resource page and the archive', async () => {
			const admin = await seedUser('Elif', 'admin');
			const { resourceId } = await seedResource({ authorId: admin.id, slug: 'eylem' });
			const resourceUrl = `/resources/${resourceId}`;

			const created = await resourceActions.setPick(
				actionEvent({
					url: `${resourceUrl}?/setPick`,
					user: admin,
					params: { id: resourceId },
					body: { resourceId, note: 'Herkes okusun.' }
				}) as never
			);
			expect(created).toMatchObject({ success: true, formType: 'setPick', created: true });

			const edited = await resourceActions.setPick(
				actionEvent({
					url: `${resourceUrl}?/setPick`,
					user: admin,
					params: { id: resourceId },
					body: { resourceId, note: '' }
				}) as never
			);
			expect(edited).toMatchObject({ success: true, created: false });
			expect((await getCuratorPickForResource(resourceId))?.note).toBeNull();

			const removed = await pickActions.removePick(
				actionEvent({ url: '/picks?/removePick', user: admin, body: { resourceId } }) as never
			);
			expect(removed).toMatchObject({ success: true, formType: 'removePick' });
			expect(await getCuratorPickForResource(resourceId)).toBeNull();
		});

		it('answers a member and an invalid note with a failure, not an exception', async () => {
			const admin = await seedUser('Elif', 'admin');
			const member = await seedUser('Mert');
			const { resourceId } = await seedResource({ authorId: member.id, slug: 'red' });

			const forbidden = await pickActions.setPick(
				actionEvent({ url: '/picks?/setPick', user: member, body: { resourceId } }) as never
			);
			expect(isActionFailure(forbidden)).toBe(true);
			expect(forbidden).toMatchObject({ status: 403, data: { formType: 'setPick' } });

			const tooLong = await pickActions.setPick(
				actionEvent({
					url: '/picks?/setPick',
					user: admin,
					body: { resourceId, note: 'a'.repeat(MAX_CURATOR_NOTE_LENGTH + 1) }
				}) as never
			);
			expect(tooLong).toMatchObject({
				status: 422,
				data: { fieldErrors: { note: [expect.stringContaining('280')] } }
			});
			expect(await testDb.select().from(curatorPicks)).toHaveLength(0);
		});

		it('redirects a plain form post back to a safe internal path', async () => {
			const admin = await seedUser('Elif', 'admin');
			const { resourceId } = await seedResource({ authorId: admin.id, slug: 'yonlendir' });

			let thrown: unknown = null;
			try {
				await pickActions.setPick(
					actionEvent({
						url: '/picks?/setPick',
						user: admin,
						json: false,
						body: { resourceId, returnTo: 'https://evil.example/' }
					}) as never
				);
			} catch (reason) {
				thrown = reason;
			}
			expect(thrown).toMatchObject({ status: 303, location: '/picks' });
		});
	});

	describe('home page deck', () => {
		it('loads the newest picks and the total, except on older feed pages', async () => {
			const admin = await seedUser('Elif', 'admin');
			for (let index = 0; index <= PICK_STRIP_SIZE; index += 1) {
				const { resourceId } = await seedResource({ authorId: admin.id, slug: `serit-${index}` });
				await setCuratorPick({ actor: admin, resourceId });
				await backdatePick(resourceId, 10 - index);
			}

			const event = (href: string) =>
				({
					depends: () => {},
					url: new URL(href),
					locals: { user: { id: admin.id, role: 'admin' } }
				}) as never;

			type Home = {
				board: {
					picks: { items: Array<{ resource: { title: string } }>; total: number };
				} | null;
			};
			const home = (await loadHome(event('http://localhost/'))) as Home;
			expect(home.board?.picks.total).toBe(PICK_STRIP_SIZE + 1);
			expect(home.board?.picks.items.map((pick) => pick.resource.title)).toEqual([
				'Başlık serit-5',
				'Başlık serit-4',
				'Başlık serit-3',
				'Başlık serit-2',
				'Başlık serit-1'
			]);

			// A type filter keeps the board above it in place; an older page is only the feed.
			const filtered = (await loadHome(event('http://localhost/?type=video'))) as Home;
			expect(filtered.board?.picks.items).toHaveLength(PICK_STRIP_SIZE);
			const older = (await loadHome(event('http://localhost/?cursor=x'))) as Home;
			expect(older.board).toBeNull();
		});
	});
});
