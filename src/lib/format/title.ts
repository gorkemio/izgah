import type { FeedResource } from '#lib/types/feed.ts';

const SEPARATORS = /\s+[|–—•·-]\s+/gu;

const plain = (text: string) => text.toLocaleLowerCase('en').replace(/[^\p{L}\p{N}]+/gu, '');

/**
 * A page title without the site name many sites append ("… | Quanta Magazine"): the card already
 * names the site. Only a last part that starts with the site's own name or is its domain goes.
 */
export function withoutSiteName(title: string, siteName: string | null, domain: string): string {
	const last = [...title.matchAll(SEPARATORS)].at(-1);
	if (!last?.index) return title;
	const suffix = plain(title.slice(last.index + last[0].length));
	const site = plain(siteName ?? '');
	const named = site.length >= 3 && suffix.startsWith(site) && suffix.length <= site.length + 8;
	return named || suffix === plain(domain) ? title.slice(0, last.index) : title;
}

/** Without a page title the address is the title: host and path, no scheme or "www.". */
export function displayAddress(url: string): string {
	if (!URL.canParse(url)) return url;
	const { hostname, pathname, search } = new URL(url);
	return `${hostname.replace(/^www\./, '')}${`${pathname}${search}`.replace(/\/$/, '')}`;
}

/** The title a link is shown with, everywhere it is shown. */
export function linkTitle(
	resource: Pick<FeedResource, 'title' | 'siteName' | 'domain' | 'canonicalUrl' | 'contentType'>
): string {
	if (resource.title) {
		return withoutSiteName(resource.title, resource.siteName, resource.domain);
	}
	const [, , , owner, name] = resource.canonicalUrl.split('/');
	return resource.contentType === 'repo' && owner && name
		? `${owner}/${name}`
		: displayAddress(resource.canonicalUrl);
}

/** "27:14" or "1:02:09". */
export function formatDuration(seconds: number): string {
	const total = Math.round(seconds);
	const pad = (value: number) => String(value).padStart(2, '0');
	const hours = Math.floor(total / 3600);
	const minutes = Math.floor((total % 3600) / 60);
	return hours > 0
		? `${hours}:${pad(minutes)}:${pad(total % 60)}`
		: `${minutes}:${pad(total % 60)}`;
}
