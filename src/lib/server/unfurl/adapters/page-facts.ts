/**
 * Small facts a page states about itself, for the v6 card layouts (docs/designs/izgah-ui-v6.md §3,
 * §9): the preview image's alternative text, the publication date, the author and a video's length.
 * Everything here is pure and bounded; the HTML parser feeds it raw strings.
 */
import type { ProviderMeta } from '#lib/types/domain.ts';
import { MAX_SITE_NAME_LENGTH, sanitizeMetadataField } from '#lib/server/unfurl/adapters/types.ts';

export const MAX_IMAGE_ALT_LENGTH = 300;
/** JSON-LD read from the page head, at most this many characters in all. */
export const MAX_JSON_LD_CHARS = 64 * 1024;
/** Longer "videos" are streams or loops; their length is not worth showing. */
const MAX_DURATION_SECONDS = 24 * 60 * 60;
export const MAX_TOPICS = 4;

export interface PageFactsInput {
	imageAlt?: string | null;
	publishedAt?: string | null;
	authorName?: string | null;
	durationSeconds?: string | number | null;
	jsonLd?: readonly string[];
}

/** `PT1H2M3S` → 3723; null for anything else. */
export function parseIsoDuration(raw: string): number | null {
	const match = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?(?:(\d+(?:\.\d+)?)S)?)?$/i.exec(raw.trim());
	if (!match || raw.trim().toUpperCase() === 'P' || raw.trim().toUpperCase() === 'PT') return null;
	const [, d, h, m, s] = match;
	const total =
		Number(d ?? 0) * 86400 + Number(h ?? 0) * 3600 + Number(m ?? 0) * 60 + Number(s ?? 0);
	return Number.isFinite(total) ? Math.round(total) : null;
}

function toDuration(raw: string | number | null | undefined): number | null {
	if (raw === null || raw === undefined) return null;
	const seconds =
		typeof raw === 'number'
			? raw
			: /^\d+(\.\d+)?$/.test(raw.trim())
				? Number(raw.trim())
				: parseIsoDuration(raw);
	if (seconds === null || !Number.isFinite(seconds)) return null;
	const rounded = Math.round(seconds);
	return rounded > 0 && rounded <= MAX_DURATION_SECONDS ? rounded : null;
}

/** An ISO 8601 date-time within a sane range, normalised to UTC; null otherwise. */
export function normalizePublishedAt(raw: string | null | undefined): string | null {
	if (typeof raw !== 'string') return null;
	const trimmed = raw.trim();
	if (!/^\d{4}-\d{2}-\d{2}/.test(trimmed) || trimmed.length > 40) return null;
	const time = Date.parse(trimmed);
	if (!Number.isFinite(time)) return null;
	const year = new Date(time).getUTCFullYear();
	if (year < 1990 || time > Date.now() + 2 * 24 * 60 * 60 * 1000) return null;
	return new Date(time).toISOString();
}

function cleanAuthor(raw: unknown): string | null {
	if (typeof raw !== 'string') return null;
	// `article:author` is often a profile URL, which is no name.
	if (/^https?:\/\//i.test(raw.trim())) return null;
	return sanitizeMetadataField(raw, MAX_SITE_NAME_LENGTH);
}

interface JsonLdFacts {
	publishedAt?: string;
	authorName?: string;
	durationSeconds?: number;
	imageAlt?: string;
}

function asArray(value: unknown): unknown[] {
	return Array.isArray(value) ? value : value === undefined || value === null ? [] : [value];
}

function nodeFacts(node: Record<string, unknown>, facts: JsonLdFacts): void {
	facts.publishedAt ??=
		normalizePublishedAt(node.datePublished as string) ??
		normalizePublishedAt(node.uploadDate as string) ??
		undefined;
	if (!facts.authorName) {
		for (const author of asArray(node.author)) {
			const name =
				typeof author === 'string'
					? cleanAuthor(author)
					: author && typeof author === 'object'
						? cleanAuthor((author as Record<string, unknown>).name)
						: null;
			if (name) {
				facts.authorName = name;
				break;
			}
		}
	}
	const types = asArray(node['@type']).map(String);
	if (types.includes('VideoObject')) {
		facts.durationSeconds ??= toDuration(node.duration as string) ?? undefined;
	}
}

/** Facts from the page's JSON-LD blocks; malformed blocks are ignored. */
export function factsFromJsonLd(blocks: readonly string[]): JsonLdFacts {
	const facts: JsonLdFacts = {};
	for (const block of blocks) {
		let parsed: unknown;
		try {
			parsed = JSON.parse(block);
		} catch {
			continue;
		}
		const queue: unknown[] = asArray(parsed);
		for (let visited = 0; queue.length > 0 && visited < 50; visited++) {
			const node = queue.shift();
			if (!node || typeof node !== 'object') continue;
			const record = node as Record<string, unknown>;
			nodeFacts(record, facts);
			queue.push(...asArray(record['@graph']));
		}
	}
	return facts;
}

/** The provider facts of an ordinary HTML page; null when it states none. */
export function pageProviderMeta(input: PageFactsInput): ProviderMeta | null {
	const fromLd = factsFromJsonLd(input.jsonLd ?? []);
	const imageAlt = sanitizeMetadataField(input.imageAlt, MAX_IMAGE_ALT_LENGTH);
	const publishedAt = normalizePublishedAt(input.publishedAt) ?? fromLd.publishedAt ?? null;
	const authorName = cleanAuthor(input.authorName) ?? fromLd.authorName ?? null;
	const durationSeconds = toDuration(input.durationSeconds) ?? fromLd.durationSeconds ?? null;

	const meta: ProviderMeta = {
		...(imageAlt ? { imageAlt } : {}),
		...(publishedAt ? { publishedAt } : {}),
		...(authorName ? { authorName } : {}),
		...(durationSeconds ? { durationSeconds } : {})
	};
	return Object.keys(meta).length > 0 ? meta : null;
}

/** Repository topics as GitHub returns them: lower-case slugs, at most four. */
export function repoTopics(raw: unknown): string[] {
	if (!Array.isArray(raw)) return [];
	return raw
		.filter((topic): topic is string => typeof topic === 'string')
		.map((topic) => topic.trim().toLowerCase())
		.filter((topic) => /^[a-z0-9][a-z0-9-]{0,49}$/.test(topic))
		.slice(0, MAX_TOPICS);
}
