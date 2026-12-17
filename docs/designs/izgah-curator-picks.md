# Izgah — Curator picks

*   **Author:** Gorkem Inanc Ozdemir
*   **Status:** Approved (2026-12-18), including the UI v5 adaptations in §4
*   **Date:** 2026-12-18

--------------------------------------------------------------------------------

## Overview

A feed shows what arrived last, not what is worth reading. Curator picks let an admin say "this one" about a link, with a line on why, and keep those picks as a numbered list the team can return to. The idea follows the "staff picks" and editorial reading lists of design and reading products (Dribbble, Behance, curated book lists): a person chooses, the choice is signed, and there is no ranking algorithm.

## Decisions (maintainer, 2026-12-18)

| Topic | Decision |
| :--- | :--- |
| Who picks | Admins, with the existing role. No new role. |
| Where picks appear | A strip above the main feed, a badge on entries, a separate archive page, and a module beside the feed (adapted in §4). |
| Model | One continuous list, newest first. No issues, weeks or expiry. |

## Goals

*   One deliberate action for an admin: pick, optionally write why, done.
*   Members see the picks without searching for them, and can always open the whole list.
*   Picks follow the resource, so a link shared three times is picked once.
*   Every change is audited, like other admin actions.

## Non-goals

*   Member votes, rankings or "trending". The roadmap removes vanity numbers; a pick is a signed human choice.
*   Notifications or digests for new picks. The weekly digest (roadmap R7) may use picks later.
*   Picks in `/api/v1` or the browser extensions.
*   Ordering picks by hand. The list is ordered by pick time.

## 1. Data model

A new table, migration `drizzle/0004_curator_picks.sql`:

| Column | Type | Notes |
| :--- | :--- | :--- |
| `id` | `text` primary key | UUID |
| `resource_id` | `text` not null | References `canonical_resources`, `ON DELETE CASCADE`; unique |
| `curator_id` | `text` not null | References `users`, `ON DELETE RESTRICT` (users are deactivated, not deleted) |
| `note` | `text` | `NULL` or 1–280 characters (`char_length`) |
| `created_at`, `updated_at` | `timestamptz` | `created_at` orders the list |

*   Index `(created_at DESC, id DESC)` for keyset pagination.
*   The same migration widens `audit_logs_action_known_check` with `admin.curator_pick_set`, `admin.curator_pick_note_updated` and `admin.curator_pick_removed`. The migration is additive, so version N−1 keeps working (CONTRIBUTING, expand and contract).

## 2. Behaviour

### 2.1 Picking

*   Only admins can pick, edit the note or remove a pick; the server enforces it (403 otherwise).
*   Picking an already picked resource replaces the note and keeps the original curator and pick time, so archive numbers do not move.
*   The note is trimmed; an empty note is stored as `NULL`. It is counted in code points, the same way PostgreSQL counts.
*   Each change writes one audit row with the resource as target. The note text itself is not copied into the audit log.

### 2.2 Visibility

*   A pick is listed only while its resource has at least one active (not deleted) share. Deleting the last share hides the pick; sharing the link again brings it back with its note.
*   A resource that was added only to sections ("silent") can be picked, and then appears in the strip. Picking it is the admin's deliberate decision to show it to everyone (maintainer, 2026-12-18).

### 2.3 Server

*   `src/lib/server/picks/service.ts`: `setCuratorPick`, `removeCuratorPick`, `listCuratorPicks` (keyset page, newest first), `countCuratorPicks` (with a cursor: the picks older than it, the number of a page's first item), `getCuratorPickForResource`, `getPickedResourceIds`.
*   Form actions `?/setPick` and `?/removePick` on `/resources/[id]` and `/picks` (`src/lib/server/picks/form-actions.ts`). They return a result for `use:enhance` and redirect to a sanitised internal `returnTo` for a plain post.
*   Loaders depend on `app:picks`; a change invalidates `app:picks` and `app:feed`.
*   Feed and search items carry `resource.isCuratorPick`.

### 2.4 Surfaces

| Surface | What it shows |
| :--- | :--- |
| Strip above the main feed (`PicksStrip.svelte`) | The newest pick with its site, title, note, curator and comment count, then the next two as one-line links, and "All picks" with the total. Only on the first page of the unfiltered main feed. Admins see a one-line hint while there are no picks; members see nothing. |
| Badge on entries (`CuratorBadge.svelte`) | "Curator pick" with an award icon in the entry header, linking to the note on the resource page. In the feed, section feeds and search. |
| Archive, `/picks` | One card per pick, numbered from the oldest ("No. 6"), newest first, 30 per page with "Older picks" and "Back to the newest". The title opens the link; the note, the curator, the first sharer, likes and a link to the discussion follow. Admins can edit the note or remove the pick from each card. |
| Resource page (`CuratorPickPanel.svelte`, `#curator-pick`) | The note, the curator and the date at the top of the side column. Admins add, edit or remove the pick there; the entry menu's "Add to picks" / "Edit curator note" opens this form with `?pick=1`. |
| Reading pane | The note and the curator, read-only. |
| Navigation | "Picks" under "Feed" in the rail; an icon link beside the notification bell in the mobile top bar; "Curator picks" in the command palette. |

## 3. Copy

English is the source; Turkish follows. Keys live under `picks.*`, `nav.picks`, `page.picks`, `palette.action.picks*` and `audit.curatorPick*`. "Seçkiler" names the list in Turkish navigation and "Kuratör seçimleri" the page.

## 4. UI v5 adaptations

The first draft of this design was written against the v3 "Studio" interface on an outdated branch. On UI v5 it changes as follows:

| First draft | On v5 | Why |
| :--- | :--- | :--- |
| A warm brass secondary accent for curator elements | No second colour: an award icon in the Jade accent, otherwise neutral | v5 §3.1 and principle 3: one accent, everything else neutral |
| A "Picks" module in a right context rail | Dropped; the note shows in the reading pane and the rail has a "Picks" item | v5 has no right context rail (§4): the reading pane takes that column |
| Route `/secimler` | `/picks` | Routes are English (`/sections`, `/search`); the label is translated |
| Separate no-JavaScript forms | `use:enhance` forms that also redirect on a plain post | v5 §8: JavaScript is required |
| Picks entry in the mobile tab bar | An icon link in the mobile top bar | The tab bar already has five items (v5 §4) |

## Alternatives considered

*   **A pick per share instead of per resource.** Rejected: the same link shared twice would need two picks, and the discussion belongs to the resource.
*   **Weekly issues ("This week's picks").** Rejected by the maintainer in favour of one continuous list; the weekly digest can quote picks later.
*   **A "featured" flag on `canonical_resources`.** Simpler, but loses the curator, the note and the pick time, and needs a column on a hot table.

## Risks

| Risk | Mitigation |
| :--- | :--- |
| The strip pushes the feed down | Three picks at most, one with a note; nothing on later pages, filters or section feeds |
| A silent resource becomes visible through a pick | Only admins pick; the archive says who picked it |
| Stale picks | Picks of deleted resources disappear with them; admins can remove a pick from the archive |

## Verification

*   `tests/integration/m17-curator-picks.test.ts`: authorization, note validation, 404s, edits keep the curator and time, audit rows and the audit CHECK matching `KNOWN_AUDIT_ACTIONS`, cascade delete, visibility and re-share, silent resources, the feed flag, keyset pagination and numbering, malformed cursors, the form actions and the strip loader.
*   `tests/e2e/m18-curator-picks.spec.ts`: an admin picks from the entry menu and sees the strip, the badge and the archive, then removes the pick; a member sees the picks without controls; the mobile top bar link.
*   `pnpm lint`, `pnpm check`, `pnpm test`, `pnpm test:e2e`; screenshots in light, dark and mobile.
