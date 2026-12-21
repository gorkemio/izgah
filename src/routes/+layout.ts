import { browser } from '$app/env';
import { loadActiveCatalog } from '#lib/i18n/index.ts';

/**
 * The browser loads only the active locale's message catalogue, before the first render
 * (izgah-ui-v6.md §11). The server loads every catalogue up front in `#lib/i18n`.
 */
export async function load(): Promise<void> {
	if (browser) {
		await loadActiveCatalog();
	}
}
