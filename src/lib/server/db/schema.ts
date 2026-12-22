import { sql } from 'drizzle-orm';
import {
	boolean,
	check,
	customType,
	index,
	integer,
	jsonb,
	pgEnum,
	pgTable,
	primaryKey,
	smallint,
	text,
	timestamp,
	uniqueIndex
} from 'drizzle-orm/pg-core';

const tsvector = customType<{ data: string }>({
	dataType() {
		return 'tsvector';
	}
});

export const userRoleEnum = pgEnum('user_role', ['member', 'admin']);
export const inviteTokenPurposeEnum = pgEnum('invite_token_purpose', ['invite', 'password_reset']);
export const contentTypeEnum = pgEnum('content_type', [
	'video',
	'repo',
	'social',
	'article',
	'web'
]);
export const unfurlStatusEnum = pgEnum('unfurl_status', ['queued', 'running', 'ready', 'failed']);
export const sourceChannelEnum = pgEnum('source_channel', ['web', 'api']);
export const unfurlJobStatusEnum = pgEnum('unfurl_job_status', [
	'queued',
	'running',
	'completed',
	'dead'
]);
export const notificationKindEnum = pgEnum('notification_kind', ['like', 'comment', 'reshare']);
export const enrichmentJobStatusEnum = pgEnum('enrichment_job_status', [
	'queued',
	'running',
	'completed',
	'dead'
]);
export const suggestionSourceEnum = pgEnum('suggestion_source', ['history', 'ai']);
export const suggestionStatusEnum = pgEnum('suggestion_status', [
	'pending',
	'accepted',
	'dismissed',
	'auto_applied'
]);

export type UserRole = (typeof userRoleEnum.enumValues)[number];
export type InviteTokenPurpose = (typeof inviteTokenPurposeEnum.enumValues)[number];
export type ContentType = (typeof contentTypeEnum.enumValues)[number];
export type UnfurlStatus = (typeof unfurlStatusEnum.enumValues)[number];
export type SourceChannel = (typeof sourceChannelEnum.enumValues)[number];
export type UnfurlJobStatus = (typeof unfurlJobStatusEnum.enumValues)[number];
export type NotificationKind = (typeof notificationKindEnum.enumValues)[number];
export type SuggestionSource = (typeof suggestionSourceEnum.enumValues)[number];
export type SuggestionStatus = (typeof suggestionStatusEnum.enumValues)[number];

export interface SuggestedSectionRef {
	sectionId: string;
	confidence: 'high' | 'medium';
}

export interface ProviderMeta {
	stars?: number;
	language?: string;
	authorName?: string;
	/** Repository topics, at most four (GitHub). */
	topics?: string[];
	/** Alternative text the page gives for its preview image (docs/designs/izgah-ui-v6.md §9). */
	imageAlt?: string;
	/** Publication date as an ISO 8601 UTC string. */
	publishedAt?: string;
	/** Video length in seconds. */
	durationSeconds?: number;
}

export const users = pgTable(
	'users',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		name: text('name').notNull(),
		email: text('email').notNull().unique(),
		emailVerified: boolean('email_verified').notNull().default(false),
		image: text('image'),
		/** Profile photo (docs/designs/izgah-ui-v5.md §10.2): a 256×256 WebP in media_assets. */
		avatarAssetKey: text('avatar_asset_key').references(() => mediaAssets.assetKey, {
			onDelete: 'set null'
		}),
		role: userRoleEnum('role').notNull().default('member'),
		isActive: boolean('is_active').notNull().default(true),
		disabledAt: timestamp('disabled_at', { withTimezone: true }),
		authVersion: integer('auth_version').notNull().default(1),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		check('users_auth_version_positive_chk', sql`${table.authVersion} >= 1`),
		check('users_email_lowercase_chk', sql`${table.email} = lower(${table.email})`)
	]
);

export const sessions = pgTable(
	'sessions',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		token: text('token').notNull().unique(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'restrict' }),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		userAuthVersion: integer('user_auth_version').notNull().default(1),
		ipAddress: text('ip_address'),
		userAgent: text('user_agent'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [index('sessions_user_id_idx').on(table.userId)]
);

export const accounts = pgTable(
	'accounts',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		accountId: text('account_id').notNull(),
		providerId: text('provider_id').notNull(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'restrict' }),
		accessToken: text('access_token'),
		refreshToken: text('refresh_token'),
		idToken: text('id_token'),
		accessTokenExpiresAt: timestamp('access_token_expires_at', { withTimezone: true }),
		refreshTokenExpiresAt: timestamp('refresh_token_expires_at', { withTimezone: true }),
		scope: text('scope'),
		password: text('password'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		uniqueIndex('accounts_provider_account_uidx').on(table.providerId, table.accountId),
		index('accounts_user_id_idx').on(table.userId)
	]
);

export const verifications = pgTable(
	'verifications',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		identifier: text('identifier').notNull(),
		value: text('value').notNull(),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [index('verifications_identifier_idx').on(table.identifier)]
);

export const inviteTokens = pgTable(
	'invite_tokens',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		tokenHash: text('token_hash').notNull().unique(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'restrict' }),
		purpose: inviteTokenPurposeEnum('purpose').notNull(),
		createdById: text('created_by_id').references(() => users.id, { onDelete: 'restrict' }),
		expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
		consumedAt: timestamp('consumed_at', { withTimezone: true }),
		revokedAt: timestamp('revoked_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [index('invite_tokens_user_purpose_idx').on(table.userId, table.purpose)]
);

export const apiKeys = pgTable(
	'api_keys',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		keyHash: text('key_hash').notNull().unique(),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'restrict' }),
		name: text('name').notNull(),
		keyPrefix: text('key_prefix').notNull(),
		authVersionAtCreation: integer('auth_version_at_creation').notNull(),
		lastUsedAt: timestamp('last_used_at', { withTimezone: true }),
		revokedAt: timestamp('revoked_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [index('api_keys_user_id_idx').on(table.userId)]
);

export const mediaAssets = pgTable(
	'media_assets',
	{
		assetKey: text('asset_key').primaryKey(),
		mimeType: text('mime_type').notNull().default('image/webp'),
		byteSize: integer('byte_size').notNull(),
		width: integer('width').notNull(),
		height: integer('height').notNull(),
		refCount: integer('ref_count').notNull().default(0),
		orphanedAt: timestamp('orphaned_at', { withTimezone: true }),
		/**
		 * Content colour (docs/designs/izgah-ui-v6.md §1): the mean colour as `#rrggbb`, and the
		 * accent as OKLCH hue and chroma × 1000 (both null when the image is neutral).
		 */
		placeholder: text('placeholder'),
		accentHue: smallint('accent_hue'),
		accentChroma: smallint('accent_chroma'),
		/** A 16 px WebP data URI shown blurred while a cover loads (§2.3). */
		lqip: text('lqip'),
		/** Narrower copies written next to the file as `<key>.w<width>.webp` (§2.4). */
		variantWidths: smallint('variant_widths')
			.array()
			.notNull()
			.default(sql`'{}'::smallint[]`),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		check('media_assets_ref_count_nonnegative_chk', sql`${table.refCount} >= 0`),
		check(
			'media_assets_placeholder_hex_chk',
			sql`${table.placeholder} IS NULL OR ${table.placeholder} ~ '^#[0-9a-f]{6}$'`
		),
		check(
			'media_assets_accent_chk',
			sql`(${table.accentHue} IS NULL AND ${table.accentChroma} IS NULL) OR (${table.accentHue} BETWEEN 0 AND 359 AND ${table.accentChroma} BETWEEN 30 AND 140)`
		),
		check(
			'media_assets_lqip_chk',
			// No semicolon in the literal: drizzle-kit would split the statement there.
			sql`${table.lqip} IS NULL OR (starts_with(${table.lqip}, 'data:image/webp') AND char_length(${table.lqip}) <= 2048)`
		),
		check('media_assets_mime_type_webp_chk', sql`${table.mimeType} = 'image/webp'`),
		check('media_assets_dimensions_positive_chk', sql`${table.width} > 0 AND ${table.height} > 0`),
		check('media_assets_byte_size_positive_chk', sql`${table.byteSize} > 0`),
		check('media_assets_key_hex64_chk', sql`${table.assetKey} ~ '^[0-9a-f]{64}$'`),
		index('media_assets_orphaned_idx')
			.on(table.orphanedAt)
			.where(sql`${table.refCount} = 0 AND ${table.orphanedAt} IS NOT NULL`)
	]
);

/**
 * One icon per site domain (docs/designs/izgah-ui-v5.md §10.1), fetched by the unfurl worker at most
 * every 30 days. `status` is 'ok' with an asset, 'none' when the site offers no usable icon and
 * 'failed' after a download or decode error.
 */
export const siteIcons = pgTable(
	'site_icons',
	{
		domain: text('domain').primaryKey(),
		assetKey: text('asset_key').references(() => mediaAssets.assetKey, { onDelete: 'set null' }),
		status: text('status').notNull(),
		sourceUrl: text('source_url'),
		fetchedAt: timestamp('fetched_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		check('site_icons_status_chk', sql`${table.status} IN ('ok', 'none', 'failed')`),
		check('site_icons_domain_length_chk', sql`char_length(${table.domain}) <= 253`),
		index('site_icons_asset_key_idx').on(table.assetKey)
	]
);

export const canonicalResources = pgTable(
	'canonical_resources',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		canonicalUrl: text('canonical_url').notNull().unique(),
		canonicalizerVersion: integer('canonicalizer_version').notNull().default(1),
		domain: text('domain').notNull(),
		contentType: contentTypeEnum('content_type').notNull().default('web'),
		contentTypeLocked: boolean('content_type_locked').notNull().default(false),
		unfurlStatus: unfurlStatusEnum('unfurl_status').notNull().default('queued'),
		title: text('title'),
		description: text('description'),
		siteName: text('site_name'),
		providerMeta: jsonb('provider_meta').$type<ProviderMeta>(),
		thumbnailAssetKey: text('thumbnail_asset_key').references(() => mediaAssets.assetKey, {
			onDelete: 'set null'
		}),
		likeCount: integer('like_count').notNull().default(0),
		commentCount: integer('comment_count').notNull().default(0),
		/** Readable page text kept by the unfurl worker for search (docs/designs/izgah-smart-capture.md §4). */
		contentText: text('content_text'),
		/** Hidden search keywords written by AI enrichment (§6). */
		aiKeywords: text('ai_keywords')
			.array()
			.notNull()
			.default(sql`'{}'::text[]`),
		searchVector: tsvector('search_vector'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		check('canonical_resources_url_length_chk', sql`char_length(${table.canonicalUrl}) <= 2048`),
		check('canonical_resources_like_count_nonnegative_chk', sql`${table.likeCount} >= 0`),
		check('canonical_resources_comment_count_nonnegative_chk', sql`${table.commentCount} >= 0`),
		index('canonical_resources_search_vector_gin_idx').using('gin', table.searchVector),
		index('canonical_resources_url_trgm_idx').using('gin', table.canonicalUrl.op('gin_trgm_ops')),
		index('canonical_resources_title_trgm_idx').using('gin', table.title.op('gin_trgm_ops')),
		index('canonical_resources_thumbnail_idx').on(table.thumbnailAssetKey)
	]
);

export const linkShares = pgTable(
	'link_shares',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		resourceId: text('resource_id')
			.notNull()
			.references(() => canonicalResources.id, { onDelete: 'cascade' }),
		authorId: text('author_id')
			.notNull()
			.references(() => users.id, { onDelete: 'restrict' }),
		rawUrl: text('raw_url').notNull(),
		note: text('note'),
		noteSearchVector: tsvector('note_search_vector'),
		isFeedVisible: boolean('is_feed_visible').notNull().default(true),
		sourceChannel: sourceChannelEnum('source_channel').notNull().default('web'),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		check('link_shares_raw_url_length_chk', sql`char_length(${table.rawUrl}) <= 2048`),
		check(
			'link_shares_note_length_chk',
			sql`${table.note} IS NULL OR char_length(${table.note}) <= 1000`
		),
		index('link_shares_feed_cursor_idx')
			.on(table.isFeedVisible, table.createdAt.desc(), table.id.desc())
			.where(sql`${table.deletedAt} IS NULL`),
		index('link_shares_resource_history_idx').on(table.resourceId, table.createdAt.asc()),
		index('link_shares_note_search_vector_gin_idx').using('gin', table.noteSearchVector),
		index('link_shares_author_id_idx').on(table.authorId)
	]
);

export const sections = pgTable(
	'sections',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		slug: text('slug').notNull().unique(),
		name: text('name').notNull().unique(),
		description: text('description'),
		sortOrder: integer('sort_order').notNull().default(0),
		/** One of the eight avatar tones; null derives it from the id (docs/designs/izgah-ui-v6.md §3.3). */
		tone: smallint('tone'),
		/** A key from the curated icon set in `src/lib/sections/icons.ts`; null shows a tone dot. */
		icon: text('icon'),
		createdById: text('created_by_id')
			.notNull()
			.references(() => users.id, { onDelete: 'restrict' }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		index('sections_sort_order_name_idx').on(table.sortOrder, table.name),
		check('sections_tone_chk', sql`${table.tone} IS NULL OR ${table.tone} BETWEEN 1 AND 8`),
		check('sections_icon_chk', sql`${table.icon} IS NULL OR ${table.icon} ~ '^[a-z0-9-]{1,32}$'`)
	]
);

export const linkShareSections = pgTable(
	'link_share_sections',
	{
		shareId: text('share_id')
			.notNull()
			.references(() => linkShares.id, { onDelete: 'cascade' }),
		sectionId: text('section_id')
			.notNull()
			.references(() => sections.id, { onDelete: 'cascade' })
	},
	(table) => [
		primaryKey({ columns: [table.shareId, table.sectionId] }),
		index('link_share_sections_section_share_idx').on(table.sectionId, table.shareId)
	]
);

export const unfurlJobs = pgTable(
	'unfurl_jobs',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		resourceId: text('resource_id')
			.notNull()
			.unique()
			.references(() => canonicalResources.id, { onDelete: 'cascade' }),
		targetUrl: text('target_url').notNull(),
		status: unfurlJobStatusEnum('status').notNull().default('queued'),
		attempts: integer('attempts').notNull().default(0),
		nextRunAt: timestamp('next_run_at', { withTimezone: true }).notNull().defaultNow(),
		lockedUntil: timestamp('locked_until', { withTimezone: true }),
		lockToken: text('lock_token'),
		lastErrorCode: text('last_error_code'),
		lastErrorMessage: text('last_error_message'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		check('unfurl_jobs_attempts_nonnegative_chk', sql`${table.attempts} >= 0`),
		index('unfurl_jobs_queued_next_run_idx')
			.on(table.status, table.nextRunAt)
			.where(sql`${table.status} = 'queued'`),
		index('unfurl_jobs_running_locked_until_idx')
			.on(table.status, table.lockedUntil)
			.where(sql`${table.status} = 'running'`)
	]
);

export const resourceLikes = pgTable(
	'resource_likes',
	{
		resourceId: text('resource_id')
			.notNull()
			.references(() => canonicalResources.id, { onDelete: 'cascade' }),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'restrict' }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		primaryKey({ columns: [table.resourceId, table.userId] }),
		index('resource_likes_user_id_idx').on(table.userId)
	]
);

export const resourceComments = pgTable(
	'resource_comments',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		resourceId: text('resource_id')
			.notNull()
			.references(() => canonicalResources.id, { onDelete: 'cascade' }),
		authorId: text('author_id')
			.notNull()
			.references(() => users.id, { onDelete: 'restrict' }),
		body: text('body').notNull(),
		deletedAt: timestamp('deleted_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		check(
			'resource_comments_body_length_chk',
			sql`char_length(${table.body}) >= 1 AND char_length(${table.body}) <= 2000`
		),
		index('resource_comments_resource_created_idx').on(table.resourceId, table.createdAt.asc())
	]
);

export const notifications = pgTable(
	'notifications',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		recipientUserId: text('recipient_user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'restrict' }),
		actorUserId: text('actor_user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'restrict' }),
		resourceId: text('resource_id')
			.notNull()
			.references(() => canonicalResources.id, { onDelete: 'cascade' }),
		commentId: text('comment_id').references(() => resourceComments.id, {
			onDelete: 'set null'
		}),
		kind: notificationKindEnum('kind').notNull(),
		readAt: timestamp('read_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		index('notifications_unread_recipient_idx')
			.on(table.recipientUserId, table.createdAt.desc())
			.where(sql`${table.readAt} IS NULL`),
		uniqueIndex('notifications_like_dedup_uidx')
			.on(table.recipientUserId, table.actorUserId, table.resourceId)
			.where(sql`${table.kind} = 'like'`)
	]
);

export const auditLogs = pgTable(
	'audit_logs',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		actorUserId: text('actor_user_id').references(() => users.id, { onDelete: 'restrict' }),
		action: text('action').notNull(),
		targetType: text('target_type').notNull(),
		targetId: text('target_id'),
		metadata: jsonb('metadata').$type<Record<string, unknown>>(),
		requestId: text('request_id'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [index('audit_logs_created_id_idx').on(table.createdAt.desc(), table.id.desc())]
);

export const searchLogs = pgTable(
	'search_logs',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		userId: text('user_id')
			.notNull()
			.references(() => users.id, { onDelete: 'restrict' }),
		sectionId: text('section_id').references(() => sections.id, { onDelete: 'set null' }),
		resultCount: integer('result_count').notNull(),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		check('search_logs_result_count_nonnegative_chk', sql`${table.resultCount} >= 0`),
		index('search_logs_created_at_idx').on(table.createdAt.desc()),
		index('search_logs_user_created_idx').on(table.userId, table.createdAt.desc())
	]
);

/** Instance-wide settings edited by admins (docs/designs/izgah-smart-capture.md §8). */
export const instanceSettings = pgTable('instance_settings', {
	key: text('key').primaryKey(),
	value: jsonb('value')
		.$type<Record<string, unknown>>()
		.notNull()
		.default(sql`'{}'::jsonb`),
	/** AES-256-GCM payload (src/lib/server/crypto/secret-box.ts); never sent to the browser. */
	secret: text('secret'),
	updatedById: text('updated_by_id').references(() => users.id, { onDelete: 'restrict' }),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const enrichmentJobs = pgTable(
	'enrichment_jobs',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		resourceId: text('resource_id')
			.notNull()
			.unique()
			.references(() => canonicalResources.id, { onDelete: 'cascade' }),
		status: enrichmentJobStatusEnum('status').notNull().default('queued'),
		attempts: integer('attempts').notNull().default(0),
		nextRunAt: timestamp('next_run_at', { withTimezone: true }).notNull().defaultNow(),
		lockedUntil: timestamp('locked_until', { withTimezone: true }),
		lockToken: text('lock_token'),
		lastErrorCode: text('last_error_code'),
		lastErrorMessage: text('last_error_message'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		check('enrichment_jobs_attempts_nonnegative_chk', sql`${table.attempts} >= 0`),
		index('enrichment_jobs_queued_next_run_idx')
			.on(table.status, table.nextRunAt)
			.where(sql`${table.status} = 'queued'`),
		index('enrichment_jobs_running_locked_until_idx')
			.on(table.status, table.lockedUntil)
			.where(sql`${table.status} = 'running'`)
	]
);

export const resourceEnrichments = pgTable('resource_enrichments', {
	resourceId: text('resource_id')
		.primaryKey()
		.references(() => canonicalResources.id, { onDelete: 'cascade' }),
	summary: text('summary'),
	language: text('language'),
	suggestedSections: jsonb('suggested_sections')
		.$type<SuggestedSectionRef[]>()
		.notNull()
		.default(sql`'[]'::jsonb`),
	provider: text('provider').notNull(),
	model: text('model').notNull(),
	promptVersion: integer('prompt_version').notNull(),
	inputHash: text('input_hash').notNull(),
	createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
	updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
});

export const shareSectionSuggestions = pgTable(
	'share_section_suggestions',
	{
		shareId: text('share_id')
			.notNull()
			.references(() => linkShares.id, { onDelete: 'cascade' }),
		sectionId: text('section_id')
			.notNull()
			.references(() => sections.id, { onDelete: 'cascade' }),
		source: suggestionSourceEnum('source').notNull(),
		status: suggestionStatusEnum('status').notNull().default('pending'),
		resolvedById: text('resolved_by_id').references(() => users.id, { onDelete: 'restrict' }),
		resolvedAt: timestamp('resolved_at', { withTimezone: true }),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		primaryKey({ columns: [table.shareId, table.sectionId] }),
		index('share_section_suggestions_section_idx').on(table.sectionId)
	]
);

export const aiUsageDaily = pgTable(
	'ai_usage_daily',
	{
		day: text('day').notNull(),
		provider: text('provider').notNull(),
		model: text('model').notNull(),
		requests: integer('requests').notNull().default(0),
		inputTokens: integer('input_tokens').notNull().default(0),
		outputTokens: integer('output_tokens').notNull().default(0),
		failures: integer('failures').notNull().default(0),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [primaryKey({ columns: [table.day, table.provider, table.model] })]
);

/**
 * Curator picks (docs/designs/izgah-curator-picks.md §2): admins surface a canonical resource with
 * an optional note. One pick per resource; a pick is listed only while the resource has an active
 * share.
 */
export const curatorPicks = pgTable(
	'curator_picks',
	{
		id: text('id')
			.primaryKey()
			.$defaultFn(() => crypto.randomUUID()),
		resourceId: text('resource_id')
			.notNull()
			.references(() => canonicalResources.id, { onDelete: 'cascade' }),
		curatorId: text('curator_id')
			.notNull()
			.references(() => users.id, { onDelete: 'restrict' }),
		note: text('note'),
		createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
		updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow()
	},
	(table) => [
		check(
			'curator_picks_note_length_chk',
			sql`${table.note} IS NULL OR (char_length(${table.note}) >= 1 AND char_length(${table.note}) <= 280)`
		),
		uniqueIndex('curator_picks_resource_uidx').on(table.resourceId),
		index('curator_picks_recent_idx').on(table.createdAt.desc(), table.id.desc())
	]
);
