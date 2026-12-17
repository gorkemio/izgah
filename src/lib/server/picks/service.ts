/**
 * Curator picks (docs/designs/izgah-curator-picks.md §2): admins surface a canonical resource with
 * an optional note. Every change is written to the audit log in the same transaction.
 */
import { and, count, desc, eq, exists, inArray, isNull, sql } from 'drizzle-orm';
import { recordAuditLog } from '#lib/server/audit.ts';
import { db, type Database } from '#lib/server/db/client.ts';
import {
	decodeTimeIdCursor,
	encodeTimeIdCursor,
	isBeforeCursor,
	preciseTimestampText
} from '#lib/server/db/cursor.ts';
import {
	canonicalResources,
	curatorPicks,
	linkShares,
	mediaAssets,
	siteIcons,
	users,
	type UserRole
} from '#lib/server/db/schema.ts';
import { t } from '#lib/i18n/index.ts';
import {
	MAX_CURATOR_NOTE_LENGTH,
	type CuratorPickItem,
	type CuratorPickPage,
	type CuratorPickSummary
} from '#lib/types/picks.ts';

export type PickReadExecutor = Pick<Database, 'select'>;

export const DEFAULT_PICK_PAGE_SIZE = 30;
const MAX_PICK_PAGE_SIZE = 60;

export type PickServiceErrorCode = 'FORBIDDEN' | 'NOT_FOUND' | 'VALIDATION_ERROR';

export class PickServiceError extends Error {
	readonly status: 403 | 404 | 422;
	readonly code: PickServiceErrorCode;
	readonly details?: Record<string, string[]>;

	constructor(
		status: 403 | 404 | 422,
		code: PickServiceErrorCode,
		message: string,
		details?: Record<string, string[]>
	) {
		super(message);
		this.name = 'PickServiceError';
		this.status = status;
		this.code = code;
		this.details = details;
	}
}

export interface PickActor {
	id: string;
	role: UserRole;
}

function assertCurator(actor: PickActor): void {
	if (actor.role !== 'admin') {
		throw new PickServiceError(403, 'FORBIDDEN', t('picks.forbidden'));
	}
}

/** Trims the note; an empty note is stored as NULL. Counts code points like `char_length`. */
function normalizeNote(raw: string | null | undefined): string | null {
	const note = (raw ?? '').trim();
	if (note === '') {
		return null;
	}
	if (Array.from(note).length > MAX_CURATOR_NOTE_LENGTH) {
		const message = t('picks.noteTooLong', { max: MAX_CURATOR_NOTE_LENGTH });
		throw new PickServiceError(422, 'VALIDATION_ERROR', message, { note: [message] });
	}
	return note;
}

/**
 * A pick is listed only while its resource still has an active share. Silent shares count: a pick
 * is an explicit admin decision to surface the resource (izgah-curator-picks.md §2.2).
 */
function hasActiveShare(executor: PickReadExecutor) {
	return exists(
		executor
			.select({ one: sql`1` })
			.from(linkShares)
			.where(and(eq(linkShares.resourceId, canonicalResources.id), isNull(linkShares.deletedAt)))
	);
}

/**
 * Picks a resource or, when it is already picked, replaces the note. The original curator and pick
 * time are kept on a note edit so the archive order and numbers stay stable.
 */
export async function setCuratorPick(input: {
	actor: PickActor;
	resourceId: string;
	note?: string | null;
	requestId?: string | null;
}): Promise<{ pickId: string; created: boolean }> {
	assertCurator(input.actor);
	const note = normalizeNote(input.note);

	return db.transaction(async (tx) => {
		const [resource] = await tx
			.select({ id: canonicalResources.id })
			.from(canonicalResources)
			.where(and(eq(canonicalResources.id, input.resourceId), hasActiveShare(tx)))
			.limit(1);

		if (!resource) {
			throw new PickServiceError(404, 'NOT_FOUND', t('picks.notFound'));
		}

		const [inserted] = await tx
			.insert(curatorPicks)
			.values({ resourceId: resource.id, curatorId: input.actor.id, note })
			.onConflictDoNothing({ target: curatorPicks.resourceId })
			.returning({ id: curatorPicks.id });

		let pickId = inserted?.id;
		const created = Boolean(inserted);

		if (!pickId) {
			const [updated] = await tx
				.update(curatorPicks)
				.set({ note, updatedAt: sql`now()` })
				.where(eq(curatorPicks.resourceId, resource.id))
				.returning({ id: curatorPicks.id });
			if (!updated) {
				// The existing pick was removed between the insert and the update.
				throw new PickServiceError(404, 'NOT_FOUND', t('picks.pickNotFound'));
			}
			pickId = updated.id;
		}

		await recordAuditLog(
			{
				actorUserId: input.actor.id,
				action: created ? 'admin.curator_pick_set' : 'admin.curator_pick_note_updated',
				targetType: 'resource',
				targetId: resource.id,
				metadata: { pickId, hasNote: note !== null },
				requestId: input.requestId ?? null
			},
			tx
		);

		return { pickId, created };
	});
}

export async function removeCuratorPick(input: {
	actor: PickActor;
	resourceId: string;
	requestId?: string | null;
}): Promise<{ pickId: string }> {
	assertCurator(input.actor);

	return db.transaction(async (tx) => {
		const [removed] = await tx
			.delete(curatorPicks)
			.where(eq(curatorPicks.resourceId, input.resourceId))
			.returning({ id: curatorPicks.id, curatorId: curatorPicks.curatorId });

		if (!removed) {
			throw new PickServiceError(404, 'NOT_FOUND', t('picks.pickNotFound'));
		}

		await recordAuditLog(
			{
				actorUserId: input.actor.id,
				action: 'admin.curator_pick_removed',
				targetType: 'resource',
				targetId: input.resourceId,
				metadata: { pickId: removed.id, pickedBy: removed.curatorId },
				requestId: input.requestId ?? null
			},
			tx
		);

		return { pickId: removed.id };
	});
}

/** Newest-first keyset page of visible picks (the feed strip and the /picks archive). */
export async function listCuratorPicks(
	options: { limit?: number; cursor?: string | null } = {},
	executor: PickReadExecutor = db
): Promise<CuratorPickPage> {
	const limit = Math.min(Math.max(options.limit ?? DEFAULT_PICK_PAGE_SIZE, 1), MAX_PICK_PAGE_SIZE);
	const cursor = decodeTimeIdCursor(options.cursor);
	const conditions = [hasActiveShare(executor)];
	if (cursor) {
		conditions.push(isBeforeCursor(curatorPicks.createdAt, curatorPicks.id, cursor));
	}

	const sharedBy = sql<string | null>`(
		SELECT u.name
		FROM link_shares ls
		INNER JOIN users u ON u.id = ls.author_id
		WHERE ls.resource_id = ${canonicalResources.id} AND ls.deleted_at IS NULL
		ORDER BY ls.created_at ASC, ls.id ASC
		LIMIT 1
	)`;

	const rows = await executor
		.select({
			id: curatorPicks.id,
			note: curatorPicks.note,
			createdAt: curatorPicks.createdAt,
			createdAtCursor: preciseTimestampText(curatorPicks.createdAt),
			curatorId: users.id,
			curatorName: users.name,
			curatorAvatarAssetKey: users.avatarAssetKey,
			resourceId: canonicalResources.id,
			canonicalUrl: canonicalResources.canonicalUrl,
			domain: canonicalResources.domain,
			contentType: canonicalResources.contentType,
			title: canonicalResources.title,
			description: canonicalResources.description,
			siteName: canonicalResources.siteName,
			thumbnailAssetKey: canonicalResources.thumbnailAssetKey,
			thumbnailWidth: mediaAssets.width,
			thumbnailHeight: mediaAssets.height,
			siteIconAssetKey: siteIcons.assetKey,
			likeCount: canonicalResources.likeCount,
			commentCount: canonicalResources.commentCount,
			sharedBy
		})
		.from(curatorPicks)
		.innerJoin(canonicalResources, eq(canonicalResources.id, curatorPicks.resourceId))
		.innerJoin(users, eq(users.id, curatorPicks.curatorId))
		.leftJoin(mediaAssets, eq(canonicalResources.thumbnailAssetKey, mediaAssets.assetKey))
		.leftJoin(siteIcons, eq(siteIcons.domain, canonicalResources.domain))
		.where(and(...conditions))
		.orderBy(desc(curatorPicks.createdAt), desc(curatorPicks.id))
		.limit(limit + 1);

	const hasMore = rows.length > limit;
	const pageRows = rows.slice(0, limit);
	const lastRow = pageRows.at(-1);

	const items: CuratorPickItem[] = pageRows.map((row) => ({
		id: row.id,
		note: row.note,
		createdAt: row.createdAt.toISOString(),
		curator: {
			id: row.curatorId,
			name: row.curatorName,
			avatarAssetKey: row.curatorAvatarAssetKey
		},
		resource: {
			id: row.resourceId,
			canonicalUrl: row.canonicalUrl,
			domain: row.domain,
			contentType: row.contentType,
			title: row.title,
			description: row.description,
			siteName: row.siteName,
			thumbnailAssetKey: row.thumbnailAssetKey,
			thumbnailWidth: row.thumbnailWidth,
			thumbnailHeight: row.thumbnailHeight,
			siteIconAssetKey: row.siteIconAssetKey,
			likeCount: row.likeCount,
			commentCount: row.commentCount
		},
		sharedBy: row.sharedBy
	}));

	return {
		items,
		hasMore,
		nextCursor: hasMore && lastRow ? encodeTimeIdCursor(lastRow.createdAtCursor, lastRow.id) : null
	};
}

/**
 * Number of visible picks (the same visibility rule as {@link listCuratorPicks}). With a cursor it
 * counts only the picks older than it: the archive number of that page's first item.
 */
export async function countCuratorPicks(
	options: { cursor?: string | null } = {},
	executor: PickReadExecutor = db
): Promise<number> {
	const cursor = decodeTimeIdCursor(options.cursor);
	const conditions = [hasActiveShare(executor)];
	if (cursor) {
		conditions.push(isBeforeCursor(curatorPicks.createdAt, curatorPicks.id, cursor));
	}
	const [row] = await executor
		.select({ total: count() })
		.from(curatorPicks)
		.innerJoin(canonicalResources, eq(canonicalResources.id, curatorPicks.resourceId))
		.where(and(...conditions));
	return row?.total ?? 0;
}

export async function getCuratorPickForResource(
	resourceId: string,
	executor: PickReadExecutor = db
): Promise<CuratorPickSummary | null> {
	const [row] = await executor
		.select({
			id: curatorPicks.id,
			note: curatorPicks.note,
			createdAt: curatorPicks.createdAt,
			curatorId: users.id,
			curatorName: users.name,
			curatorAvatarAssetKey: users.avatarAssetKey
		})
		.from(curatorPicks)
		.innerJoin(canonicalResources, eq(canonicalResources.id, curatorPicks.resourceId))
		.innerJoin(users, eq(users.id, curatorPicks.curatorId))
		.where(and(eq(curatorPicks.resourceId, resourceId), hasActiveShare(executor)))
		.limit(1);

	if (!row) {
		return null;
	}
	return {
		id: row.id,
		note: row.note,
		createdAt: row.createdAt.toISOString(),
		curator: {
			id: row.curatorId,
			name: row.curatorName,
			avatarAssetKey: row.curatorAvatarAssetKey
		}
	};
}

/** The subset of the given resources that carry a visible pick (card badges). */
export async function getPickedResourceIds(
	resourceIds: readonly string[],
	executor: PickReadExecutor = db
): Promise<Set<string>> {
	if (resourceIds.length === 0) {
		return new Set();
	}
	const rows = await executor
		.select({ resourceId: curatorPicks.resourceId })
		.from(curatorPicks)
		.innerJoin(canonicalResources, eq(canonicalResources.id, curatorPicks.resourceId))
		.where(and(inArray(curatorPicks.resourceId, [...resourceIds]), hasActiveShare(executor)));
	return new Set(rows.map((row) => row.resourceId));
}
