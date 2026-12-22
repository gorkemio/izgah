import { avatarTone } from '#lib/format/avatar.ts';
import type { ContentAccent, FeedResource } from '#lib/types/feed.ts';

/** What decides a link's colour. */
export type TintSource = Pick<FeedResource, 'domain'> & {
	media: Pick<FeedResource['media'], 'kind' | 'accent'>;
	site: Pick<FeedResource['site'], 'iconKey' | 'accent'>;
	owner: Pick<NonNullable<FeedResource['owner']>, 'accent'> | null;
};

/** No colour of its own. `initial` also keeps an element from inheriting the tint around it. */
export const NEUTRAL_TINT = 'initial';

/** Hue and chroma only: every use sets its own lightness with `oklch(from var(--tint) …)`. */
function colour(accent: ContentAccent | null): string {
	return accent ? `oklch(0.6 ${accent.c} ${accent.h})` : NEUTRAL_TINT;
}

/**
 * The colour a link is shown in, as a value for the `--tint` custom property
 * (docs/designs/izgah-ui-v6.md §1, §18.3).
 *
 * It is the colour of what the reader sees: the picture, then the site it stands for. A repository
 * wears its owner's colour. A site without an icon takes a tone from its domain, as members do from
 * their id.
 */
export function linkTint({ domain, media, site, owner }: TintSource): string {
	switch (media.kind) {
		case 'repo':
			return colour(owner?.accent ?? null);
		case 'video':
			// The site of a video is a host for everybody, so its colour says nothing about the video.
			return colour(media.accent);
		case 'cover':
		case 'thumb':
			return colour(media.accent ?? site.accent);
		case 'tile-icon':
		case 'tile-monogram':
			return site.iconKey ? colour(site.accent) : `var(--avatar-${avatarTone(domain)})`;
	}
}
