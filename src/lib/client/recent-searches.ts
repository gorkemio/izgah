/*
 * The member's last searches, for the empty command palette (docs/designs/izgah-ui-v6.md §7). They
 * stay in this browser, apart for every member, and go when the member signs out.
 */
const MAX_RECENT = 5;
const MIN_LENGTH = 2;

const keyOf = (userId: string) => `izgah-recent-searches:${userId}`;

export function readRecentSearches(userId: string): string[] {
	try {
		const stored: unknown = JSON.parse(localStorage.getItem(keyOf(userId)) ?? '[]');
		return Array.isArray(stored)
			? stored.filter((entry): entry is string => typeof entry === 'string').slice(0, MAX_RECENT)
			: [];
	} catch {
		// Storage can be blocked or hold something else; the palette just has no history.
		return [];
	}
}

export function addRecentSearch(userId: string, query: string): void {
	const text = query.trim().replace(/\s+/g, ' ').slice(0, 200);
	if (text.length < MIN_LENGTH) {
		return;
	}
	const same = text.toLocaleLowerCase('tr');
	const rest = readRecentSearches(userId).filter((entry) => entry.toLocaleLowerCase('tr') !== same);
	try {
		localStorage.setItem(keyOf(userId), JSON.stringify([text, ...rest].slice(0, MAX_RECENT)));
	} catch {
		// Blocked or full: nothing to remember.
	}
}

export function clearRecentSearches(userId: string): void {
	try {
		localStorage.removeItem(keyOf(userId));
	} catch {
		// Nothing was stored then.
	}
}
