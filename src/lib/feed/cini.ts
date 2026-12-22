/**
 * The çini motifs (docs/designs/izgah-ui-v6.md §18.3): a site without a picture is shown as a wall of
 * tiles with a motif chosen from its domain, so it looks the same everywhere and every time. The
 * shapes are the `[data-motif]` rules in components.css.
 */
export const MOTIFS = ['petal', 'star', 'rings', 'weave', 'kite', 'arch', 'frame', 'leaf'] as const;

export type Motif = (typeof MOTIFS)[number];

/** FNV-1a: short, similar keys still land on different motifs. */
export function motifOf(key: string): Motif {
	let hash = 0x811c9dc5;
	for (const char of key.toLowerCase()) {
		hash = Math.imul(hash ^ char.codePointAt(0)!, 0x01000193);
	}
	// The low bits of FNV repeat with a short period; fold the high ones in.
	return MOTIFS[((hash ^ (hash >>> 15)) >>> 0) % MOTIFS.length]!;
}

/** A link's motif: its site's, or its owner's for a repository, as every repository shares a site. */
export function linkMotif(link: {
	domain: string;
	contentType: string;
	canonicalUrl: string;
}): Motif {
	const owner = link.contentType === 'repo' ? link.canonicalUrl.split('/')[3] : undefined;
	return motifOf(owner ? `${link.domain}/${owner}` : link.domain);
}
