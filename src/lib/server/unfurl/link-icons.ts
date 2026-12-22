/**
 * The icons that belong to a link: its site's (docs/designs/izgah-ui-v5.md §10.1) and, for a GitHub
 * repository, its owner's avatar (izgah-ui-v6.md §18.6). Best effort: nothing here throws, and what
 * was fetched in the last 30 days is not fetched again.
 */
import { refreshRepoOwnerIcon, refreshSiteIcon } from '#lib/server/media/site-icons.ts';
import type { MediaDiskCheckOptions } from '#lib/server/media/storage.ts';
import { fetchHtmlMetadata } from '#lib/server/unfurl/adapters/html-meta.ts';
import type { AdapterOptions } from '#lib/server/unfurl/adapters/types.ts';

export async function refreshLinkIcons(
	link: { domain: string; canonicalUrl: string },
	/** Icons the page itself named; without them the site's home page is asked. */
	candidates: readonly string[] | undefined,
	options: { adapterOptions?: AdapterOptions; mediaOptions?: MediaDiskCheckOptions } = {}
): Promise<void> {
	const iconOptions = {
		safeFetchOptions: options.adapterOptions?.safeFetchOptions,
		mediaOptions: options.mediaOptions
	};
	const favicon = `https://${link.domain}/favicon.ico`;
	// API adapters (YouTube, GitHub, X) never read the page head, so ask the site's home page for its
	// icons instead of settling for /favicon.ico (docs/designs/izgah-ui-v6.md §9). The finder runs at
	// most once per domain per refresh period, through the same safe-fetch limits.
	const finder = async (): Promise<string[]> => {
		try {
			const home = await fetchHtmlMetadata(`https://${link.domain}/`, options.adapterOptions);
			return [...new Set([...(home.metadata.iconCandidates ?? []), favicon])];
		} catch {
			return [favicon];
		}
	};
	await refreshSiteIcon(link.domain, candidates?.length ? candidates : finder, iconOptions);
	await refreshRepoOwnerIcon(link.canonicalUrl, iconOptions);
}
