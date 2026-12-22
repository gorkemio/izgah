/**
 * How a link, a section and a member look, as in the web app (docs/designs/izgah-ui-v6.md §3.3,
 * §18.3). The extension is packaged on its own, so these are copies of `src/lib/feed/cini.ts`,
 * `src/lib/format/avatar.ts` and `src/lib/sections/icons.ts`; tests/unit/extension-cini.test.ts at
 * the repository root fails when they drift apart.
 */
export const MOTIFS = ['petal', 'star', 'rings', 'weave', 'kite', 'arch', 'frame', 'leaf'] as const;

export type Motif = (typeof MOTIFS)[number];

/** Icons in public/section-icons.svg. A newer server may name one this build does not have. */
export const SECTION_ICONS =
	'app-window book-open bot briefcase camera chart-column clapperboard cloud code cpu database flask-conical gamepad-2 globe graduation-cap headphones heart leaf lightbulb map newspaper palette rocket shield terminal users wrench'.split(
		' '
	);

/** FNV-1a: short, similar keys still land on different motifs. */
export function motifOf(key: string): Motif {
	let hash = 0x811c9dc5;
	for (const char of key.toLowerCase()) {
		hash = Math.imul(hash ^ char.codePointAt(0)!, 0x01000193);
	}
	return MOTIFS[((hash ^ (hash >>> 15)) >>> 0) % MOTIFS.length]!;
}

/** One of the eight tones (`--tone-1` … `--tone-8`), stable for the same id. */
export function toneOf(id: string): number {
	let hash = 0;
	for (const char of id) {
		hash = (hash * 31 + char.codePointAt(0)!) >>> 0;
	}
	return (hash % 8) + 1;
}

/** Up to two letters of a member's name. */
export function initials(name: string, locale: string): string {
	const words = name.trim().split(/\s+/u).filter(Boolean);
	return [words[0], words.length > 1 ? words.at(-1) : '']
		.map((word) => Array.from(word ?? '')[0] ?? '')
		.join('')
		.toLocaleUpperCase(locale);
}

/** The host as the feed shows it: no scheme, no leading "www.". */
export function displayHost(raw: string): string {
	try {
		return new URL(raw).hostname.replace(/^www\.(?=.)/, '');
	} catch {
		return '';
	}
}

/** A link's motif: its site's, or its owner's for a repository, as every repository shares a site. */
export function linkMotif(raw: string): Motif {
	const host = displayHost(raw);
	const [owner, name, ...rest] = host
		? new URL(raw).pathname.replace(/\/$/, '').split('/').slice(1)
		: [];
	const isRepo = /^git(hub|lab)\.com$/.test(host) && name && rest.length === 0;
	return motifOf(isRepo ? `${host}/${owner}` : host);
}

/** An icon that came with the tab, and its colour (null for a monochrome one). */
export interface PageIcon {
	host: string;
	src: string;
	tint: string | null;
}

/**
 * Dresses `root` (its `.cini` wall and the plate on it) for a link: the tab's own icon in its own
 * colour, or the site's first letter in the tone of its domain. `initial` means "no colour".
 */
export function paintLink(root: HTMLElement, url: string, icon: PageIcon | null): void {
	const host = displayHost(url);
	const own = icon?.host === host ? icon : null;
	root.style.setProperty('--tint', own ? (own.tint ?? 'initial') : `var(--tone-${toneOf(host)})`);
	root.querySelector<HTMLElement>('.cini')!.dataset.motif = linkMotif(url);
	const plate = root.querySelector<HTMLElement>('.plate-link');
	if (!plate) return;
	if (own) {
		const img = plate.ownerDocument.createElement('img');
		img.src = own.src;
		img.alt = '';
		plate.replaceChildren(img);
	} else {
		plate.textContent = (host[0] ?? '?').toUpperCase();
	}
}

/** A section's mark: its icon on a chip in its tone, or a dot in the tone (izgah-ui-v6.md §3.3). */
export function sectionMark(
	doc: Document,
	section: { id: string; tone?: number | null; icon?: string | null }
): HTMLElement {
	const mark = doc.createElement('span');
	mark.className = 'section-mark';
	mark.setAttribute('aria-hidden', 'true');
	mark.style.setProperty('--tone', `var(--tone-${section.tone ?? toneOf(section.id)})`);
	const hasIcon = SECTION_ICONS.includes(section.icon ?? '');
	mark.toggleAttribute('data-icon', hasIcon);
	const use = (href: string) => {
		const svg = doc.createElementNS('http://www.w3.org/2000/svg', 'svg');
		const shape = doc.createElementNS('http://www.w3.org/2000/svg', 'use');
		shape.setAttribute('href', href);
		svg.append(shape);
		return svg;
	};
	mark.append(hasIcon ? use(`/section-icons.svg#${section.icon}`) : '', use('#i-check'));
	return mark;
}
