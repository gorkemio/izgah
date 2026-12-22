/*
 * What flows from page to page (docs/designs/izgah-ui-v6.md §18.4): a link's cover and title move
 * between the place it was opened from and its own page, and back. Entries mark themselves with
 * `data-resource-id` and their parts with `data-link-cover` and `data-link-title`; the names exist
 * only while a transition runs, so nothing has to be unique the rest of the time. A section's mark and
 * name flow between its card and its page the same way.
 */
const PARTS = ['cover', 'title'] as const;

/** The resource a path belongs to: `/resources/{id}`. */
export function resourceIdOf(path: string | undefined): string | null {
	return path?.match(/^\/resources\/([^/]+)/)?.[1] ?? null;
}

function isOnScreen(element: Element): boolean {
	const { top, bottom, left, right, width } = element.getBoundingClientRect();
	return width > 0 && bottom > 0 && right > 0 && top < innerHeight && left < innerWidth;
}

/** The id of the entry a link's page was opened from, so that Back returns the picture there. */
let openedFrom: string | null = null;

const coverWidth = (entry: Element) =>
	entry.querySelector('[data-link-cover]')?.getBoundingClientRect().width ?? 0;

/**
 * Names the parts of the entry that shows `resourceId`: the one around `origin`, the element the
 * visitor used; without it, the one the page was opened from or the one with the largest cover on the
 * screen. Returns a function that removes the names.
 */
export function nameLinkParts(resourceId: string, origin: EventTarget | null = null): () => void {
	const entries = [
		...document.querySelectorAll<HTMLElement>(`[data-resource-id="${CSS.escape(resourceId)}"]`)
	];
	const used = entries.find((element) => origin instanceof Node && element.contains(origin));
	if (used) {
		openedFrom = used.id || null;
	}
	const visible = entries.filter(isOnScreen).sort((a, b) => coverWidth(b) - coverWidth(a));
	const entry = used ?? visible.find((element) => element.id === openedFrom) ?? visible[0];
	const named = PARTS.flatMap((part) => {
		const element = entry?.querySelector<HTMLElement>(`[data-link-${part}]`);
		if (!element || !isOnScreen(element)) return [];
		element.style.viewTransitionName = `link-${part}`;
		return [element];
	});
	return () => {
		for (const element of named) {
			element.style.removeProperty('view-transition-name');
		}
	};
}

/** The section a path belongs to: `/sections/{slug}`. */
export function isSectionPath(path: string | undefined): boolean {
	return /^\/sections\/[^/]+/.test(path ?? '');
}

/**
 * Names the mark and the name of a section on the page: those of the card around `origin`, of the
 * card with `sectionId`, or of the section page's own heading. Returns the id with a function that
 * removes the names.
 */
export function nameSectionParts(
	origin: EventTarget | null = null,
	sectionId: string | null = null
): { id: string | null; remove: () => void } {
	const entries = [...document.querySelectorAll<HTMLElement>('#main-content [data-section-id]')];
	const entry =
		entries.find((element) => origin instanceof Node && element.contains(origin)) ??
		entries.find((element) => element.dataset.sectionId === sectionId) ??
		(sectionId === null && entries.length === 1 ? entries[0] : undefined);
	const named = (['mark', 'name'] as const).flatMap((part) => {
		const element = entry?.querySelector<HTMLElement>(`[data-section-${part}]`);
		if (!element || !isOnScreen(element)) return [];
		element.style.viewTransitionName = `section-${part}`;
		return [element];
	});
	return {
		id: entry?.dataset.sectionId ?? null,
		remove: () => {
			for (const element of named) {
				element.style.removeProperty('view-transition-name');
			}
		}
	};
}
