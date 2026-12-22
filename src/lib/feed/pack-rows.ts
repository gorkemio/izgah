import type { FeedResource } from '#lib/types/feed.ts';

/**
 * How an entry is laid out (docs/designs/izgah-ui-v6.md §18.3): `lead` has its picture on top across
 * the column, `split` beside the text, and two `pair` entries share a row.
 */
export type EntryForm = 'lead' | 'split' | 'pair';

/** A stored picture this wide is sharp across the whole column. */
export const MIN_LEAD_PX = 1000;

export interface PackItem {
	id: string;
	resource: {
		id: string;
		media: Pick<FeedResource['media'], 'kind'>;
		thumbnailWidth: number | null;
	};
}

/**
 * Chooses the form of every entry of one day. It only groups neighbours: the order of the entries,
 * and with it `j`/`k` and the document, never changes.
 *
 * Entries without a wide picture of their own pair up from the end of their run, so a new link at
 * the top of the day takes a row of its own instead of moving everything below it. `breakBefore` is
 * the entry with the last-visit marker, which starts a row. A resource in `shownLarge` is already on
 * the board above, so its picture does not lead a day again.
 */
export function packRows(
	items: readonly PackItem[],
	breakBefore: string | null = null,
	shownLarge: ReadonlySet<string> = new Set()
): Map<string, EntryForm> {
	const forms = new Map<string, EntryForm>();
	let run: string[] = [];
	const endRun = () => {
		run.forEach((id, index) => {
			forms.set(id, run.length % 2 === 1 && index === 0 ? 'split' : 'pair');
		});
		run = [];
	};
	let hasLead = false;
	for (const { id, resource } of items) {
		if (id === breakBefore) endRun();
		if (resource.media.kind !== 'cover') {
			run.push(id);
			continue;
		}
		endRun();
		const leads: boolean =
			!hasLead && (resource.thumbnailWidth ?? 0) >= MIN_LEAD_PX && !shownLarge.has(resource.id);
		hasLead ||= leads;
		forms.set(id, leads ? 'lead' : 'split');
	}
	endRun();
	return forms;
}
