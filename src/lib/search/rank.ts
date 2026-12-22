import { fold } from './highlight.ts';

/**
 * How well a name answers what was typed (docs/designs/izgah-ui-v6.md §17.2): 4 it starts with it,
 * 3 one of its words does, 2 it contains it, 1 the letters appear in order, 0 not at all. Case and
 * accents do not count. An empty query matches everything alike.
 */
export function matchRank(name: string, query: string): 0 | 1 | 2 | 3 | 4 {
	const needle = fold(query.trim());
	if (!needle) {
		return 2;
	}
	const text = fold(name);
	const at = text.indexOf(needle);
	if (at === 0) {
		return 4;
	}
	if (at > 0) {
		return text.split(/[^\p{L}\p{N}]+/u).some((word) => word.startsWith(needle)) ||
			!/[\p{L}\p{N}]/u.test(text[at - 1])
			? 3
			: 2;
	}
	// Letters in order, for initials such as "tb" → "Tüm bölümler"; shorter ones match by chance.
	let found = 0;
	for (const char of text) {
		if (char === needle[found]) {
			found += 1;
		}
	}
	return needle.length >= 2 && needle[0] === text[0] && found === needle.length ? 1 : 0;
}

/** The entries that match, best first; equal ones keep their order. */
export function rankEntries<T>(
	entries: readonly T[],
	query: string,
	names: (entry: T) => { name: string; also?: string }
): { entry: T; rank: number }[] {
	return entries
		.map((entry) => {
			const { name, also } = names(entry);
			const rank = matchRank(name, query);
			// Other words an entry goes by count, but never above a match in its own name.
			return { entry, rank: rank || (also && matchRank(also, query) >= 2 ? 1.5 : 0) };
		})
		.filter(({ rank }) => rank > 0)
		.sort((a, b) => b.rank - a.rank);
}
