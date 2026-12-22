# Izgah UI v6 — "Çini"

*   **Author:** Gorkem Inanc Ozdemir
*   **Status:** Approved. The direction and the four decisions below were approved by the maintainer on 2026-12-21, and the living board (§18), which makes the home page fuller and the motion bolder, on 2026-12-22. Where §18 and an earlier section differ, §18 wins. Amends [izgah-ui-v5.md](./izgah-ui-v5.md) (§13); everything v5 says that this document does not change still applies.
*   **Date:** 2026-12-21

--------------------------------------------------------------------------------

## Overview

*Çini* is the glazed tile of Turkish craft: each piece carries its own colour, set into a calm wall. In v6 each link is such a tile: it shows its own image, or a carefully made cover, and its own colour. The interface around it stays the quiet, neutral v5 system.

v6 keeps everything v5 built underneath: the single token source, Geist, the jade accent, the effect levels, server rendering with form actions, the enforced CSP, English and Turkish parity and the E2E hooks. What changes is how much of each link the interface shows, and the finish of every surface, motion and state.

## The problem

v5 fixed the "unfinished" reading of v4, but the feed is still a column of text. A walkthrough of the running app and a code audit on 2026-12-21 found:

*   **Images are tiny or missing.** Stored previews are up to 1200×630, but the feed shows them as a 96–112 px side thumbnail (`src/lib/components/feed/LinkAttachment.svelte:150`). Links without a preview have no visual anchor at all, and YouTube, X and GitHub only ever try `/favicon.ico`, so most entries show a letter tile.
*   **Identity is text only.** Every section shows the same grey `#`; nothing distinguishes one link from another at a glance.
*   **Wide screens are half empty.** The reading pane that v5 §4 opens by default on the first entry was never built that way.
*   **Surfaces are flat.** One of the four glass surfaces v5 allows is used; the sticky day header is opaque; no surface has a lit edge; images have no inner outline.
*   **Overlays snap.** No dialog, popover or toast has entry or exit motion; the navigation trail (v5 §3.7) and the sliding tab indicators are missing.
*   **The system drifted.** Four primary-button implementations (the code uses a jade fill where v5 asks for ink), three tab patterns, three empty states, dialogs at 12 px radius instead of 16, uppercase labels the v5 bans forbid, a type scale that no longer matches v5 §3.2.
*   **Data goes unused.** The command palette receives site icons, thumbnails and avatars it never draws; notifications have no faces; admin metrics are tables.

The research behind this document (link libraries, 2025–26 craft sources, platform support) is summarised in §16 and kept in full in the maintainer's local research notes.

## Decisions (2026-12-21)

| Topic | Decision |
| :--- | :--- |
| How far "visual feast" goes | **Richness comes from content.** Large covers, colour derived from each link's image and site icon, generated cover tiles, glass on the navigation layer, layered light and meaningful motion. The v5 bans stay (decorative gradients, glow, shimmer); no image-derived blurred backdrops either. |
| Feed layout | **One adaptive stream.** Each card takes its form from its content (wide cover, side thumbnail, cover tile; special cards for video, repositories and social posts). No view switcher, no masonry feed. Sections and Picks get gallery and editorial layouts. |
| Server data | **Full media pipeline.** A migration with colour and placeholder data per image and icon, width variants with `srcset`, richer unfurl metadata, and a backfill from files already on disk (§9). |
| Section identity | **Automatic and customisable.** Each section gets a tone derived from its id (one of the eight tested avatar tones); an admin can change the tone and pick an icon from a curated Lucide set. No emoji. This closes the v5 §17 question. |
| Scope | The app first; the browser extensions and izgah.com in the last milestone (§14). |

## Principles

1.  **Content is the colour.** The interface is neutral; each link brings its own light: its image, its icon's colour, its generated cover. Jade stays for interaction and selection only.
2.  **Images at the size they deserve.** A good image becomes a wide cover, a small or square one stays at the side, a link without an image gets a designed cover tile. A poor image is never enlarged.
3.  **One light source.** Layered shadows tinted to the surface, a lit top edge in dark mode, hairlines. Glass only on the navigation layer.
4.  **Motion by frequency.** Frequent actions (⌘K, j/k, filters) are instant; occasional ones (like, menu) are short; rare ones (a pick, your own new share) may delight. Motion starts at its trigger, can be interrupted, and exits faster than it enters.
5.  **Use the canvas.** Three columns on wide screens: the rail, the board with its feed, and a side column that gives way to the reading pane (§18.2).
6.  **Craft in every detail.** Concentric radii, trimmed text boxes, tabular numbers, P3 jade; empty, loading and error states are designed too.
7.  **One system.** One button, one segmented control, one empty state, one media frame, one site icon.
8.  **The bans hold.** No decorative gradients, glow, shimmer, particles, uppercase micro-labels, emoji as icons or illustrations. Cards do not lift on hover; only a cover may tilt under the pointer (§18.4).

## 1. Content colour

*   **Extraction (server, at ingest).** For every stored image and site icon: a placeholder colour (the mean, from `sharp().stats()`) and an accent (Material Color Utilities `QuantizerCelebi` + `Score` over 64 px pixels, transparent pixels skipped, with a sentinel instead of the library's Google-blue fallback).
*   **Clamping.** The accent is stored as OKLCH hue (0–359) and chroma. Chroma below 0.03 counts as neutral (no accent); chroma is capped at 0.14 and at the sRGB limit for that hue at lightness 0.50 and 0.80.
*   **Where it goes.** Only inside the link: the link card's surface takes a light tint (8 %, §15) and a tinted border; covers sit on the placeholder colour; cover tiles use the tone as their ground. Text stays on token colours. Interactive controls keep jade.
*   **Delivery.** Per-item values reach the DOM as inline custom properties (`--h`, `--c`, `--ph`), which the CSP already allows; the theme sets the lightness. Example: `--link-accent: oklch(var(--accent-l) var(--c) var(--h))`, mixed into the surface with `color-mix()`.
*   **Accessibility.** Colour is never the only signal of type. Under high contrast, forced colours and the Reduced effect level, tints fall back to neutral surfaces. A unit test sweeps all 360 hues at the maximum tint in both themes: text and secondary text ≥ 4.5:1, accent marks ≥ 3:1.

## 2. Media and covers

### 2.1 The cover decision

Masters are never upscaled, so the stored size is the original size up to 1200×630. `src/lib/feed/media-kind.ts` decides:

| Condition | Kind | Shown as |
| :--- | :--- | :--- |
| GitHub repository | `repo` | Repository card (GitHub's own image repeats the title) |
| Video with an image ≥ 320 px after trimming letterbox bars | `video` | 16:9 cover, play mark, duration |
| Image ≥ 600 px wide, aspect ratio 1.5–2.1 | `cover` | Wide 1.91:1 cover with a blurred micro placeholder |
| Image 150–600 px, square or logo-like | `thumb` | Side thumbnail; flat images are contained on a tinted ground |
| No image, or under 150 px, icon ≥ 32 px | `tile-icon` | Cover tile led by the site icon |
| No image and no usable icon | `tile-monogram` | Cover tile with a monogram |

### 2.2 Cover tiles

Plain HTML and CSS, so the text stays live and nothing is rendered on the server as an image. A flat ground in the site icon's tone (neutral when the icon is monochrome), the site icon at its native size or an integer multiple, or a large monogram; one flat motif chosen deterministically from the domain (lab choice, §15). Same frame and radius as photo covers, `aria-hidden`, never a gradient.

### 2.3 Media frame

`MediaFrame.svelte` owns every image: fixed aspect ratio from stored dimensions, the placeholder colour, the micro placeholder for covers, a −1 px inner outline (an `outline`, so it survives forced colours), a 240 ms fade-in only when the image was not already decoded, and the error fallback. `SiteIcon.svelte` replaces the three icon implementations and falls back to a letter tile in the icon's tone.

### 2.4 Delivery

Width variants (320, 640, 960 below the master) as `<key>.w{n}.webp`, served with `srcset` and `sizes` through an allow-listed `?w=` on the thumbnail route, with ETags.

## 3. Cards

### 3.1 Feed entry

*§18.3 replaces the order and the forms below; the rest of this section still applies.*

```
[avatar] Priya Nair · 18:41 · [◆] AI tools                         [⋯]
Ran the new models on a laptop — surprisingly fast for long PDFs.
┌────────────────────────────────────────────────────────────────┐
│ ┌────────────────────────────────────────────────────────────┐ │
│ │                    wide cover (1.91:1)                     │ │
│ └────────────────────────────────────────────────────────────┘ │
│ [icon] example.com · Article · 6 min · 12 Dec                   │
│ The title, up to two lines, balanced                            │
│ Two lines of description.                                       │
└────────────────────────────────────────────────────────────────┘
[♥ 5]   [💬 2]   [↗ Open]   [⧉ Copy]
```

*   The header row is the same on every card (avatar · member · time · section mark); the body takes its form from the kind (§2.1). The note stays the most readable text.
*   **Variants:** `cover` (image above the text), `thumb` (image at the side), `tile` (cover tile at the side, or above for picks), and per-type bodies:
    *   **Repository:** owner avatar, `owner/name`, description, stars, a language dot (a small map of Linguist colours, MIT) and up to four topic chips.
    *   **Video:** 16:9 poster, play mark, duration chip, channel.
    *   **Social post:** the post text as a quote with the author.
    *   **Article:** reading time, author and date in the facts line.
*   The title is never hidden behind an image.
*   Hover (fine pointers only): the surface and border step up once; nothing moves. Actions press to `scale(.97)`. Copy turns its icon into a check for 1.5 s instead of showing a toast; the screen-reader announcement stays.
*   Kept for the E2E contract: `article.share-card#share-{id}`, `.link-attachment`, `img.card-thumbnail`, `.card-thumbnail-frame`, `.card-title-link`.

### 3.2 Day header

Sticky; glass once it is stuck, with a hairline that appears on scroll (progressive enhancement). It shows the date, the number of links and the avatars of that day's sharers (at most three and "+N").

### 3.3 Section mark

`SectionMark.svelte`: a tone dot, or the chosen Lucide icon on a small tone chip. Used in the rail, card chips, `/sections` tiles, the composer, the command palette and the extensions' popup. Tones are the eight `--avatar-N` tokens, so they are already contrast-tested in every palette.

## 4. Material and light

*   **Shadows:** two or three layers tinted toward the surface hue (ambient plus direct), lower opacity as elevation grows. High contrast keeps no shadows.
*   **Lit edge:** a new `edge` role (an inset 1 px top highlight) on cards, popovers and the ink button in dark mode; none in high contrast.
*   **Neutrals:** the current cool neutrals (§15).
*   **Accent depth:** jade in Display P3 where the screen supports it (`@media (color-gamut: p3)`); the hex values stay as the tested base.
*   **Radii:** v5's 6/8/12/16 scale, applied concentrically (inner radius = outer radius − padding).
*   **Glass:** the mobile top bar and tab bar, sticky page headers and the command palette. The rail becomes solid and one step dimmer, because nothing scrolls behind it (§13).

## 5. Typography

*   The v5 §3.2 scale becomes Tailwind `--text-*` tokens (12/13/15/18/28/40 px) and replaces arbitrary sizes such as `text-[13px]`.
*   `text-wrap: balance` on titles, `pretty` on notes and comments (progressive), `tabular-nums` on times and counts, `text-box: trim-both cap alphabetic` on buttons and badges (progressive).
*   No second family: monospace stays the system stack, for keyboard keys and IDs only.

## 6. Motion

Tokens: `--ease-out: cubic-bezier(.23, 1, .32, 1)`, `--ease-move: cubic-bezier(.77, 0, .175, 1)`, `--ease-drawer: cubic-bezier(.32, .72, 0, 1)`, a `linear()` spring; durations 120 (press), 180 (pop), 240 (pane), 450 ms (sheet). `src/lib/motion/index.ts` exports the same values.

| Moment | Motion | Duration | Reduced |
| :--- | :--- | :--- | :--- |
| Press | `scale(.97)` | 120 ms | none |
| Like | one pop to 1.15, the count rolls | ≤ 300 ms | colour and count |
| Copy | icon and word cross-fade to a check from `scale(.6)`, back after 2 s; an error state too | 150 ms | icon swap |
| Menu, popover | from the trigger, .96 → 1 with opacity; exit faster | 180 / 140 ms | opacity ≤ 100 ms |
| Dialog | .96 → 1 with opacity, backdrop fades | 220 / 180 ms | opacity |
| Reading pane | 16 px slide with opacity; crossfade when the entry changes | 240 ms | instant |
| Card to resource page | shared-element transition of cover and title (exists today) | 260 ms | none |
| Your own new share | drops in from above, brief jade border | 250 ms | appears in place |
| Image | placeholder colour, then fade-in (only if not cached) | 240 ms | instant |
| Filter, section | list crossfade, direction-aware | 180 ms | instant |
| Tab indicator | slides | 200 ms | jumps |
| Navigation | the trail runs along the top | while loading | static bar |
| ⌘K, j/k, typing a filter | no motion | — | — |

*   Overlays use `@starting-style` with `transition-behavior: allow-discrete` (native `<dialog>` and `popover`) and Bits UI's `data-starting-style` / `data-ending-style` with `--bits-floating-transform-origin`. Where a browser cannot animate `display` (Firefox), exits simply skip.
*   View transitions stay same-document, name elements only for the moment of the transition, and carry `types` for forward and back.

## 7. Shell and layout

*   **≥ 1280 px:** rail · board and feed · side column. The reading pane is not open by default (2026-12-22): it takes the side column's place when an entry is opened and gives it back when it closes (§18.2).
*   **Rail:** solid, one step dimmer than the page; sections with their `SectionMark` and their number of links. The highlight glides to the row under the pointer, and the active line runs from the old page's row to the new one's.
*   **Mobile:** glass top bar with a hairline on scroll; the tab bar becomes a floating glass capsule inside the safe area, with a sliding indicator, hiding on scroll down and returning on scroll up.
*   **Navigation trail:** a 2 px jade line along the top while a navigation takes longer than 150 ms.
*   **Toasts:** bottom right from 768 px, above the tab bar on mobile; at most three visible, stacked with depth; an icon per tone; entry and exit motion. The stack opens under the pointer, the focus or a touch, and its clocks stop while it is open.
*   **Notifications:** a panel beside the bell with "All" and "Unread", grouped by day, each row with the member's face and a glyph for what they did. Opening the panel clears the count; closing it (or following a row) marks what it showed as read, up to the newest row it listed, so a notification that arrives meanwhile stays unread. The dots stay until then.
*   **Overlays of the shell:** the notification panel and the account menu are native popovers with anchor positioning (`PopoverPanel`), not Bits UI, which takes about 24 kB out of the start-up JavaScript.
*   **Command palette:** glass; rows of one height with a site icon, section mark or glyph; a preview column (cover, facts, or the section's or site's numbers) from 1024 px; no opening animation. Empty, it offers recent searches, sections, popular sites and actions. A strong match among sections and actions stands above the links. Recent searches live in the browser per member, only for searches that led somewhere, and signing out or "Clear recent" removes them.

## 8. Screens

*   **Resource page and reading pane:** the link across the full width on a mat in its own colour: the picture beside the text from 780 px of room, above it otherwise; the facts, the title, the abstract, the labelled machine summary, then Open, Like, comments and Copy in one row. A cover picture opens at its full size. Below it the discussion, with the curator's pick and the share history beside it (on phones the comment form stays in reach above the tab bar, on one line until it is used), then up to four newest links of the same sections (those that share more sections first) and up to four more of the same site. The reading pane shows the same `ResourceHero`, stacked and with an `h2`; a like given there reaches the card in the feed.
*   **Search:** the scope is a segmented control (the two `name="scope"` radios stay), then the type filter. Before a search the page offers the member's last searches (kept in this browser only, shared with ⌘K), the sections, the eight sites the team links to most, and what the search understands, with examples that run. Results show the day with the time, because no day heading stands above them; `mark.hl` stays.
*   **Sections:** cards on a mat in the section's colour: the newest four covers spread like a hand of cards, of which the newest lies open and a fine pointer opens the others; the mark, the name, the link count, the description, the last contributors and the last activity. The section page opens with the same mark, name and ground, and the mark and the name flow between the two (§18.4). An admin chooses the colour and the icon in the section form, with a live preview; the automatic colour stays the default.
*   **Picks:** an editorial issue: the newest pick is the cover story across the full width, the others stand in two columns; a large number in the link's own colour, the curator's note set as a quote, the byline, and the admin's actions in the last row. Under full effects the large number drifts 10 px against its cover while the page scrolls.
*   **Notifications:** avatars (the actor joins the payload), type glyphs, day groups, an unread dot; a sheet on mobile.
*   **Settings:** the member's photo, name and address on a mat in their own colour, then titled cards of rows (`Panel`, `PanelRow`: the name and what it does, the control beside it). The mode, the palettes and the effect level are native radios shown as cards; the theme cards draw a corner of the feed with the real tokens through `data-scheme`, so they follow the palettes by themselves, and the mode opens as the circular reveal from the chosen card. Yes-or-no preferences use one switch, a native checkbox with `role="switch"`. API keys keep their form on the page (one field needs no dialog) and gain a copy button for the server address.
*   **Admin:** stat tiles (a figure, its name, a note, a glyph); links and searches per day as columns over 30 days, and AI requests over seven (`DayChart`), a single series each, so the split by channel appears in the readout and in the table instead of in a second colour; sections as bars in their own colour. A chart is read with the pointer or the arrow keys, the line above it names the day, and the tables stay. The member table keeps one ⋯ menu per row, and "Save role" appears once the picked role differs. The audit log shows recorded values as lines instead of JSON, with its filter in the table's header. Smart capture is one settings card and one card for usage, queue and deletion.
*   **Sign-in screens:** a wall of 24 cover tiles closes once, clockwise and in under two seconds, around a sample entry with the real card styles and translated text; it is sized so that a 1280 × 720 window needs no scrolling. Phones show the brand line only.
*   **Errors:** the status on three cover tiles, the message, the request id with a copy check, another try where that can help (429 and 5xx), and one way back.
*   **izgah.com:** the app's tiles and colours without a build step or a library. The screenshot leans back in front of a tile wall and straightens as it is scrolled into place; then three steps tell how a pasted address becomes an entry and a conversation, beside a stage that shows each step. The features carry new screenshots, a section list in its own colours and a small column chart, and a row of tiles closes the page. All of it is CSS on the scroll position (`animation-timeline: view()`, named timelines with `timeline-scope`) and animates `transform` and `opacity` only; without support, below 901 px and with reduced motion the stage shows the finished entry.
*   **Browser extensions:** the popup opens with the page being shared as a link card: a mat in its colour, a tile wall with its motif and a plate, then the site, the content type and the title. The colour and the motif follow the feed's rules for a link without a picture (§18.3), so the card already looks like the entry it becomes. The plate carries the site's icon only when the browser hands it over as data (Firefox does); Chrome gives an address, and loading it would be a request to the viewed site, so without data the plate shows the first letter in the domain's tone. The address, the note, the sections and the content type follow, and the usual popup stays under the 600 px browsers allow. Section chips are native checkboxes with the section's mark; a selected chip turns its icon into a check on the same tone, and the selection itself stays jade. The confirmation shows the link's tiles with a check that settles on the plate, and the setup card a row of five tiles. The options page follows Settings: the connected member on a mat in their own colour, then one panel of rows. Motion is CSS only and plays once. The extensions are packaged on their own, so they carry copies of the motifs, the hashes and the section icons; `tests/unit/extension-cini.test.ts` fails when they drift from the app.

## 9. Server additions

*   **`GET /api/v1/sections`** returns each section's `tone` and `icon` (null when the admin chose none), for the extensions. A server without them still works: the popup derives the tone from the id and shows a dot.
*   **Migration `0005`:** `media_assets` gains `placeholder`, `accent_hue`, `accent_chroma`, `lqip` and `variant_widths`; `site_icons` is unchanged, because an icon's colour and stored size (at most 64 px, so ≥ 32 px means the site served at least that) come from its own `media_assets` row; `sections` gains `tone` (1–8, null = derived from the id) and `icon` (an allow-listed key, null = tone dot); CHECK constraints for every range.
*   **Writer:** colour after encoding, the micro placeholder for cover-class images, width variants, letterbox trimming, the SVG loader blocked. Orphan cleanup and restore know the variants.
*   **Metadata:** `og:image:alt` (used as alt text), `theme-color`, published time and author, video duration (Open Graph and JSON-LD), the GitHub owner avatar (stored as a 64 px asset) and up to four topics. Icon discovery adds manifest icons (`purpose: any`) and reads the root page of API-handled domains at most every 30 days. Every fetch goes through `safe-fetch.ts`.
*   **Backfill:** a resumable, idempotent `media:backfill` CLI command that works from files on disk; an admin action to re-unfurl for the new metadata, with its own audit action.
*   **One select, one type:** `src/lib/server/feed/select.ts` serves the feed, search, the resource page and picks; `FeedShareItem` lives only in `src/lib/types/feed.ts` and gains `resource.media`, `resource.site` and `resource.readingMinutes` (from the stored text, shown as at most "15+ min").

## 10. Effects and accessibility

Every v6 effect has a reduced form, applied under the Reduced effect level, `prefers-reduced-motion`, high contrast and forced colours (v5 §7): no glass (opaque surfaces), no tints (neutral surfaces), no running animations, fades of at most 100 ms where a change would otherwise go unnoticed. Rings that matter are outlines, not only box shadows, so they survive forced colours. The axe tour gains the reduced-effects pass v5 promised and covers `/picks` and `/sections`.

## 11. Budgets

*   Feed route JavaScript ≤ 177.2 kB gzip and total CSS ≤ 60 kB gzip (v5 §7). Room is made first: only the active locale's message catalogue loads in the browser (about 15 kB), the reading pane, keyboard help and card edit dialogs load on demand, and the unused legacy palettes leave the app CSS.
*   `pnpm size` builds the app and measures both from the Vite manifest: Kit's client entry, `app.js`, the route's nodes and everything they import statically, plus the larger message catalogue, in gzip kilobytes of 1000 bytes (as Vite reports them). It fails when a budget is exceeded and runs at every milestone.

## 12. E2E contract

v5 §14 still holds. In particular: `article.share-card#share-{id}`, `.link-attachment img.card-thumbnail`, `#share-composer-inline`, `#share-composer-dialog`, `#command-palette-dialog`, `#keyboard-help-dialog`, `dialog.side-peek-dialog.is-docked`, native `<dialog>` elements, the two search scope radios, `mark.hl` and the Turkish accessible names. Selectors change only in the same commit as the markup. New scenarios: the default-open reading pane, a cover tile for a link without an image, the mobile tab bar, reduced effects (no running animation, no `backdrop-filter`), and an admin giving a section an icon.

## 13. Relation to v5

| v5 | Change in v6 |
| :--- | :--- |
| §3.4 Elevation | Shadows tinted to the surface; a lit top edge in dark mode |
| §3.5 Glass | The rail is solid and one step dimmer (nothing scrolls behind it, and the code already renders it solid); glass stays on the mobile bars, sticky headers and the command palette |
| §3.6 Faces, icons and images | Replaced by §2 (cover decision, cover tiles, media frame, site icons) |
| §3.2 Typography | Same scale, now as tokens; the drift in `src/lib/styles/tokens.css` is removed |
| §4 Toasts | The custom toaster stays (svelte-sonner was rejected in v5 §1.2); §7 describes its finish |
| §5.1 Feed entry | Replaced by §3.1 |
| §5.8 Sections | Gallery tiles and the section mark (§8) |
| §17 Open questions | Section identity decided (Decisions); the team's screen feedback is gathered on the new home page (§18) |
| §9 Using 21st.dev | Replaced by §17: licences are read from the upstream repository, adapted code is credited, and the candidates were revised |
| §1.4, §1.5 Motion library | The React-free parts of the `motion` package are allowed for pointer and spring motion (§18.5); `motion/react` and every React runtime stay out |
| §3.0 "Cards that jump on hover" | Still banned for cards; a cover may tilt under a fine pointer (§18.4) |
| §7 Only `transform` and `opacity` animate | One exception: the theme switch reveals the new theme with `clip-path` (§18.4) |

## 14. Milestones

| # | Content | Done when |
| :--- | :--- | :--- |
| M0 | This document, the research notes, drift fixes in the other documents | The maintainer approves |
| M1 | Richer demo seed (site icons, avatars, picks, every media kind); the visual lab was replaced by a review of the real home page (2026-12-22, §15) | Choices recorded in §15 |
| M2 | Defects, budget room, one component set (button, segmented, navigation tabs, empty state, media frame, site icon, dialog finish, toaster, shared table and validation code), tokens, material and type | Checks pass, budgets hold |
| M2b | The interactions in §17.2 that need no lab choice: copy, like, counters, load more, the new-links pill, skeleton timing, keyboard help, ⌘K behaviour, menu motion and the card context menu, the toast stack, the mobile tab bar, tooltip delays | Checks pass, budgets hold |
| M3 | The media pipeline (§9) | Integration tests pass; no visible change |
| M4 | Feed cards, cover tiles, day header, default-open reading pane, picks strip | Checks and screenshots |
| M5 | Section mark, rail, tab bar, trail, overlays, toasts, command palette, view transitions | Checks and screenshots |
| M6 | Resource page, reading pane, search, sections, picks, notifications | Checks and screenshots |
| M7 | Settings, admin, sign-in, errors | Checks and screenshots |
| M8 | Browser extensions (within their 30 KB budget) and izgah.com, with new screenshots | Extension checks pass |
| M9 | Size report, screenshot gallery, `ARCHITECTURE.md`, `THIRD_PARTY_NOTICES.md` | Everything in Verification passes |

Defect fixes may ship as their own small change; M3 ships on its own because it changes no visuals; the visual milestones collect on one branch and merge together, as in v5.

Since 2026-12-22 the remaining work follows the waves below. Each milestone keeps its content; the waves set the order, and the home page replaces the visual lab as the place where choices are judged.

| Wave | Content | Milestones |
| :--- | :--- | :--- |
| 0 Ground | §18, the merged media pipeline, the `motion` package, richer demo data | M1 (seed), M3 |
| 1 Home page | Board, side column, card forms, çini tiles, section marks, the share flight, page transitions; then a stop for the maintainer's review in light and dark, desktop and mobile | M4, parts of M5 |
| 2 Shell | Rail highlight, mobile tab bar, ⌘K preview, notifications, toast stack, theme reveal, the interactions of M2b | M2b, M5 |
| 3 Content | Resource page, reading pane, picks, sections (with the admin's tone and icon pickers), search | M6 |
| 4 The rest | Settings, admin, sign-in, errors | M7 |
| 5 Outside | izgah.com, README images, `ARCHITECTURE.md`, `THIRD_PARTY_NOTICES.md`, the size report | M8 (izgah.com), M9 |

The browser extensions (the other half of M8) were not part of these waves; they followed on the same day (§8, §15).

## 15. Decision log

*   **2026-12-21 (M0):** content-led richness with the v5 bans kept; one adaptive stream; full media pipeline; automatic, customisable section tones and icons; app first. Glass rail replaced by a solid, dimmer rail.
*   **2026-12-21 (M3, first part):** no icon columns on `site_icons` (see §9). `@material/material-color-utilities` stays on 0.3.x because 0.4.0 cannot be loaded by Node. The LQIP check uses `starts_with` because drizzle-kit splits SQL at a semicolon. Article authors now appear in the künye line of newly unfurled pages. Still to come in M3: letterbox trimming, `theme-color`, the GitHub owner avatar, manifest icons and the admin re-unfurl action.
*   **2026-12-21 (21st.dev):** the maintainer's paid 21st.dev plan grants no extra rights. §17 replaces v5 §9 and lists the adopted sources, each MIT or a reference only. `link-preview`, `expandable-tabs`, `spotlight-card`, `shine-border` and `aurora-background` leave the candidate list. M2b, the interaction pack, runs before the lab. Copy loses its blur. The reading pane's resize handle is our own (no `paneforge`) and its width lives in a cookie.
*   **2026-12-21 (M2, budgets):** the first `pnpm size` measurement was 181.2 kB, 4.0 kB over budget; the v5 M11 figure of 170.6 KB predates curator picks and used a method that was not recorded, so headroom is measured with `pnpm size` from now on. Loading only the active catalogue brought the feed route to 168.5 kB, and loading the reading pane and keyboard help on demand to 162.0 kB (15.2 kB room); CSS is 52.3 kB. The card edit dialogs move out with the M4 card rewrite rather than now, and the unused Künye palettes leave the app CSS when the CSS budget needs the room.
*   **2026-12-21 (M2, material and motion):** shadows are three layers (ring, direct, ambient), tinted to zinc in light mode, and no layer gets more opaque as elevation grows; their strength stays open for the lab. Every `shadow-*` utility, popover and dialog carries the `--edge` role, which only dark mode draws. Display P3 raises jade's chroma at the same lightness and hue (`oklch(0.5163 0.128 167.5)` light, `oklch(0.7769 0.16 167.4)` dark), never under high contrast or in the contrast palettes; the first-paint e2e test accepts the P3 value where the browser reports a P3 screen. `--ease` now points to `--ease-out`. The press is `scale(.97)` (the `press` utility and `.btn`) and exists only outside reduced effects, replacing v5's 1 px nudge. The primary button is ink everywhere, as v5 §3.0 already said (the code had drifted to jade); jade moves to an `accent` variant and `.btn-accent`. The type scale exists as `text-meta` … `text-display`; arbitrary sizes and the old `--type-*` shorthands move to it screen by screen in M4 to M7, with visual checks, not in one sweep. `pnpm tokens` now formats its output with Prettier, because layered shadows wrap.
*   **2026-12-21 (M2, components):** `MediaFrame` owns every stored image (link card, picks, reading pane, resource page). It keeps the stored ratio, shows the placeholder colour (and a micro placeholder at 1.08 scale) until the image is decoded, draws its edge as a −1 px outline so forced colours keep it, fades in over 240 ms only when the image was not decoded at hydration, and reports a failure so the caller falls back. It is adapted from interior's blur-up image, whose blur-and-saturate "develop" became an opacity fade (v5 §7); the placeholder props wait for M3's `resource.media`. `SiteIcon` replaces three copies, and its letter tile takes the icon's tone once M3 stores one. `EmptyState`, composed from the shadcn-svelte Empty parts, is a glyph tile, one sentence, an optional quieter line and at most one action; `sm` sits in panels, popovers and threads and `inset` drops the dashed frame. It replaces eleven variants. Dialogs that are not confirmations get `DialogHeader`: the title and an X button that keeps the dialog's own accessible name ("Kapat", "Düzenlemeyi kapat"). Confirmation dialogs keep their title and Cancel button, and dialog motion stays with M5. Toasts get an icon per tone (none for neutral) that carries the colour while the text stays at full contrast; they sit bottom right from 768 px, with a 12 px radius and the material shadow, and the stack and motion stay with M2b. One `.data-table` style in the component layer serves the six admin tables, which tune it with `--table-cell-align`, `--table-cell-pad`, `--table-label-width` and `--table-stack-align`. `watchFieldValidity` replaces five copies of the inline validation code. Feed JavaScript grew from 162.8 to 169.7 kB (7.5 kB room): the shared components land in eleven small start-up chunks, and merging small start-up chunks with Rolldown's `codeSplitting` groups is the lever if M2b needs room. CSS fell from 53.7 to 51.2 kB.
*   **2026-12-22 (the living board):** the maintainer found the result still too plain and asked for a fuller site with bolder motion. Decided: no React (Svelte plus the React-free parts of `motion`); the app first, then izgah.com; the home page becomes a living board above the feed; colour from content with bold motion. §18 records it.
*   **2026-12-22 (lab choices closed):** there is no separate lab; the home page itself is reviewed. Pinned: tint strength 8 %; the cover tile motif is a pattern (§18.3); the current cool neutrals; card form §18.3; the side column gives way to the reading pane (§18.2); hover highlight, avatar fan and picks cover preview are adopted; the theme switch is a circular reveal (`clip-path`, an exception to v5 §7). Shadow and edge strength and the glass header stay as built unless the review changes them.
*   **2026-12-22 (wave 1 approved):** the maintainer approved the new home page in light and dark, desktop and mobile. Waves 2 to 5 follow without another stop; every wave ends with screenshots.
*   **2026-12-22 (wave 2, the shell):** §7 and §17.2 describe what was built. Kit components that no page uses are kept out of Tailwind's scan (`@source not` in `src/app.css`, guarded by `tests/unit/css-sources.test.ts`), because their class names went into every page's CSS. The feed route is at 150.6 kB of 177.2 (174.9 before the shell's popovers became native) and CSS at 53.1 kB of 60. The e2e server has its own Vite cache (`node_modules/.vite-e2e`), because sharing one with a running `pnpm dev` replaced that server's modules and broke open pages. Left for wave 3, next to the screens they belong to: load more, the new-links pill, the card context menu, the keyboard help sheet, tooltip delays, and Undo after "Mark all as read".
*   **2026-12-22 (wave 3, the content):** §8 and §17.2 describe what was built, with the interactions wave 2 had left. `getRelatedLinks` and `listSectionCovers` read what the pages show in one query each and send pictures and titles only. Two defects of wave 1 are fixed: the line of the last visit pushed a paired card over the next row and now runs across the pair, and entries outside the feed (search, the share history) showed a time without its day. Dark site icons stand on a light plate in the dark theme. The feed route is at 152.7 kB of 177.2 and CSS at 58.3 kB of 60, so wave 4 has to replace the old settings and admin styles rather than add to them.
*   **2026-12-22 (wave 4, settings and administration):** §8 and §17.2 describe what was built. Day columns replace the planned sparklines, because a line without days cannot be read, and the API key form stays on the page. The unused Künye slots (`--light-*`, `--dark-*`, `--accent-*`) left the app's CSS; the contrast test now checks what the extensions and izgah.com ship. Reduced effects also drop animation delays: without that, a staggered entrance still appeared piece by piece. The admin tables' repeated styles moved to the component layer. The feed route is at 153.9 kB of 177.2 and CSS at 59.2 kB of 60.
*   **2026-12-22 (wave 5, izgah.com and the documents):** §8 describes the page. The members' tones are written into `site/palette.css` only, because the extensions do not use them. The product pictures come from the production build on a database of its own with the drawn demo art, so no other site's picture is in the repository. Safari frame 1241 is not used. The popup's pictures stay as they are until the extensions follow. With this the waves of §14 are built; the extensions and a manual round in Firefox and Safari remain.
*   **2026-12-22 (M8, browser extensions):** §8 describes the popup and the options page. The maintainer approved adding `tone` and `icon` to `GET /api/v1/sections` (§9). The generator now writes the eight tones, the shadows and the surface edge into `extensions/src/styles/palette.css`, and `scripts/build-section-icons.mjs` writes the icon sprite for the app and the extensions. A page's icon is used only as data, because the extension promises to talk only to the team's server. The maintainer decided that Chrome keeps the letter: showing icons there would need a request to the viewed site, or the `favicon` permission with its install warning. Room came from the background script, which carried both message catalogues for one menu label and now asks the browser for it. Store build: zip 91.4 KB (Chrome) and 91.5 KB (Firefox), JavaScript and CSS 27.2 KB gzip of 30 (28.3 before). izgah.com shows new popup pictures. A manual round in Firefox and Safari remains.

## 16. Research summary

*   **Link libraries and readers** (Reeder, mymind, Cosmos, Raindrop, Karakeep, Readeck, Linkwarden, Readwise Reader): the best ones keep one fixed header and shape the body by content; none of the self-hosted ones combines content-shaped cards, content colour and editorial picks.
*   **Content colour** follows Apple Music's per-artwork colours and Chromium's favicon-tinted tiles; placeholders follow Mux's micro-image approach; cover tiles follow the "plain beats cheesy" lesson of generative book covers.
*   **Craft** follows Apple's navigation-only glass, Linear's 2026 refresh (dimmer sidebar, softer borders, no coloured icon backgrounds), Vercel's layered shadows and concentric radii, and frequency-based motion.
*   **Platform** (December 2026: Chrome 158–159, Firefox 161–162, Safari 26–27.3): oklch, `color-mix()`, `light-dark()` and container queries are core; view transitions, scroll-driven animations, `@starting-style` and `text-box` are progressive enhancements.

## 17. Using 21st.dev

Replaces v5 §9. The maintainer's paid 21st.dev plan lifts the download limit and adds AI credits. It grants no rights to any component, and 21st.dev sells none (21st.dev Terms, 20 July 2026). What may be adapted depends only on the component's upstream licence.

### 17.1 Rules

1.  **Find and read only.** The 21st CLI searches the catalogue and reads code (`21st search`, `21st get`). Nothing is installed from it (`21st add`), 21st AI is not used, and 21st.dev's own demo files are not ported: the Terms keep demos and display changes with 21st Labs.
2.  **Licence from the source.** The licence is read from the upstream repository's LICENSE file or the source file's own licence header, never from the 21st.dev label, which is wrong in both directions. MIT, Apache-2.0 and ISC qualify. MIT with the Commons Clause does not, because AGPL-3.0 §10 forbids the extra restriction.
3.  **Credit.** An adapted file starts with a comment: `Adapted from <repository>/<path> (<licence>, © <holder>); found via https://21st.dev/<path>`. `THIRD_PARTY_NOTICES.md` lists it under "Adapted components" with the repository, licence and holder, the 21st.dev page (the Terms ask for a link back) and our file.
4.  **No licence, no code.** Without a licence file or header, a component is a visual and behaviour reference only: no code or class lists are copied, and ours is written from scratch.
5.  **Never used, even when bought:** Aceternity UI (free and Pro), Magic UI Pro, animate-ui, Skiper UI, shadcnblocks, and every paid tier (Kokonut UI Pro, Caliper UI Pro, the paid parts of shadcnstore and shadcnspace).
6.  **Adapting.** Animations of `clip-path`, `width`, `height`, `filter: blur` and `stroke-dashoffset` become `transform` and `opacity` (v5 §7). Gradients, glow, blur and particles are dropped (v5 §3.0). Behaviour sits on Bits UI primitives where they exist, text comes from the message catalogues and colour from tokens. Every piece has a reduced form (§10) and fits the budgets (§11).

### 17.2 Adopted sources

Numbers are 21st.dev component ids. Licences were checked on 2026-12-21 and are checked again when a component is adapted. "Reference" means our code is written from scratch.

| Izgah part | Source | Licence | What we take | Milestone |
| :--- | :--- | :--- | :--- | :--- |
| `ui/segmented`: feed filter, search scope | 23552 segmented control, ddoemonn/interior | MIT | A second label layer inside the thumb moves the opposite way, so the text under the thumb changes colour crisply; roving tabindex, Home and End | M2 |
| `ui/nav-tabs`: settings sub-navigation, admin pages | 49942 sliding tabs, xevrion/ui-lab | MIT | A hover pill that appears where the pointer is; an underline whose edges follow two springs (`translateX`, `scaleX`), rendered on the server; links with `aria-current`, not tab roles | M2 |
| `MediaFrame` | blur-up image, ddoemonn/interior | MIT | The image shows after `img.decode()`; no fade for a cached image; the placeholder is scaled to 1.08 to hide its blurred edge | M2 |
| Copy | 23529 copy button, ddoemonn/interior | MIT | Copied and error states; an `execCommand` fallback where the Clipboard API is missing (instances served over plain HTTP), through one `copyText()` helper | M2b |
| Like | 23534 like burst, ddoemonn/interior | MIT | The tap shows at once and errors roll back. One request at a time: taps meanwhile only change the wish, and the last one is sent when the answer differs from it, so no answer can arrive out of order. No timer, no cancelled requests, no sparks | M2b |
| Counters | 51357 number roll, assistant-ui | MIT | Every digit is a strip of ten that moves with `transform`; formatted with `Intl`; the server renders the final value; screen readers get the plain number; replaces `AnimatedNumber` | M2b |
| Load more | 23540 load more, ddoemonn/interior | MIT | Loads 600 px ahead at most three times, then hands back to the button, which moves focus to the first new entry; its three words share one cell, so nothing jumps | Wave 3 |
| New-links pill | 23546 new items pill, ddoemonn/interior | MIT | Flies in and leaves in 160 ms; the announcement waits 700 ms and is dropped if the pill is gone by then | Wave 3 |
| Skeletons | 23557 skeleton swap, ddoemonn/interior | MIT | Not shown before 120 ms; once shown, stays at least 380 ms | M2b |
| Keyboard help | 49922 shortcut sheet, xevrion/ui-lab | MIT | Pressing a listed shortcut lights its row. No search: the sheet lists nine shortcuts | Wave 3 |
| ⌘K behaviour | 46702 command menu, uibrik | Reference | Ranking (word start, then substring, then letters in order), recents, a way out of a scope without matches, IME-safe input, `aria-live` results. No nested pages or key sequences: `g` and the rest already have their own shortcuts | M2b |
| Menus, card context menu | 23560 context menu, ddoemonn/interior | MIT | A right click beside the links of a card opens its ⋯ menu at the pointer, on the side with room, with focus on the first action. Links, selected text, touch and Shift keep the browser's menu, because a link's own menu (open in a new tab, copy) matters more here | Wave 3 |
| Toasts | Sonner | MIT | Three visible, stacked with depth; our toaster stays (v5 §1.2) | M2b |
| Mobile tab bar | 52886 tab bar, xevrion/ui-lab; 23532 hide on scroll, ddoemonn/interior | MIT | A sliding pill, outline-to-filled icons, a .96 press; hides after 14 px down and returns after 10 px up, always visible in the top 24 px, ignores iOS overscroll, holds while a menu is open | M2b |
| Tooltip and hover-card delays | 35045 hover card, kuratlielia/uiarc | MIT | Not needed: the interface has no tooltip component; controls carry visible words or a `title` | None |
| Card states, künye line | 46391 link preview and 46371 card carousel, chatcn | Reference | A skeleton in the final layout; the image fades in only when not cached; a failed preview becomes a plain link; a "·" never starts or ends a wrapped line | M4 |
| Avatar stack in the day header | 52920 avatar group, GooseUI | MIT | CSS only; "+N" labelled with the hidden names; initials when an image fails | M4 (with the fan-out) |
| Reading pane | 46472 artifact panel, chatcn | Reference | Resizable and remembered in a cookie, so the server renders the width; a 16 px slide in 280 ms, out in 200 ms; a bottom sheet below 768 px. The handle is ours (`role="separator"`, arrow keys) | M4 |
| One gliding tooltip on the action bar | 50360 tooltip group, xevrion/ui-lab | MIT | Not needed, for the same reason | None |
| Hover highlight in the rail and menus | 39507 fluid hover highlight, SmoothUI | MIT | The highlight glides within a list, fades in fresh on return and out in 80 ms | M5 |
| Notification bell | notification bell, xevrion/ui-lab | MIT | The bell swings once when the count grows; the count rolls; the panel's rows and dots | Wave 2 |
| Cover zoom | 54024 morphing dialog, GooseUI; 39859 lightbox, Kokonut UI (free) | MIT | Only the idea: a native `<dialog>` whose picture grows out of the small one and returns to it with `transform` alone, written from scratch; a click anywhere, the button or Escape closes it and focus returns | Wave 3 |
| Share history, notification day groups | 35051 timeline, kuratlielia/uiarc | MIT | Sticky day labels, `<time>` in `APP_TIME_ZONE`, a rail drawn with `scaleY`, arrow keys between rows | M6 |
| Comments | 26900 comment thread, RMahammad/motiq | MIT | Pending, then sent, or failed with Retry; the key stays when the real id arrives, so focus stays (on `use:enhance`) | M6 |
| Notifications | 47830 notification center, PrequelUI Animate; 52882 notification bell, xevrion/ui-lab | MIT | All and Unread, day groups, no Undo, because closing the panel marks what it showed as read anyway; one last-read marker: the badge clears on open, the dots stay until the panel closes | M6 |
| Picks archive | 28258 hover image list, SmoothUI | MIT | The row's cover follows the pointer; mouse and trackpad only | M6 |
| Error pages | 29364 error page, hirael | Reference | Another try and home; the request id with a copy button. No collapsible details: there is one line of them | Wave 4 |
| Admin charts | 47840 KPI card, 45564 stat card; 49917 bar chart, xevrion/ui-lab | Reference; MIT | A chart inspected with arrow keys (`role="img"` with instructions), column targets and the readout from the bar chart. No deltas: the instance has no goal a rise would serve | Wave 4 |
| Theme cards | 554 theme toggle, Campsite | Reference | The System card shows both schemes, split along the diagonal | Wave 4 |
| API keys | 50811 data table, ui.cnippet.dev | MIT | Not needed: at most five keys, each with its prefix in mono, its last use and one action | None |
| izgah.com screenshots | 1241 Safari frame, Magic UI | MIT | Not needed: the screenshot leans in front of the tile wall, and a frame would add an invented address bar | None |
| Picks deck on the board | 29138 coverflow carousel, SmoothUI | MIT | The pose of a cover by its distance from the middle (angle, scale, depth, opacity); arrow keys on the region; the position as "n / total". The drag engine is native scroll-snap and the pose is CSS (`animation-timeline: view(inline)`) | Wave 1 |
| Popular links | 52867 leaderboard, xevrion/ui-lab | MIT | Rows glide to a new rank without a bounce; the leader is set apart; rank and score are read out | Wave 1 |
| Week rhythm | 49917 bar chart, xevrion/ui-lab | MIT | The whole column is the hit target; one tab stop with arrow keys, Home and End; the other columns dim; the tooltip rides above the column | Wave 1 |
| Cover tilt | 1448 tilt, Motion Primitives | MIT | Two springs from the pointer position to `rotateX` and `rotateY` | Wave 1 |
| Section mosaic | 28111 hover expand, SmoothUI | MIT | One tile opens while the others make room, with `transform` instead of `width` | Wave 3 |

### 17.3 Not adopted

*   **`link-preview` (Aceternity):** sends every link to microlink.io from the browser.
*   **Blur Fade (Magic UI):** animates `filter: blur`. Entries do settle into place while scrolling (§18.4), with `transform` only, so text at the edge of the screen keeps its contrast.
*   **Morphing Dialog (Motion Primitives):** needs framer-motion; 54024 does the same natively.
*   **Tweet cards:** fetch from X while the page renders; the social quote is built from unfurled data.
*   **Count-up tickers:** count from zero whenever a number comes into view.
*   **Bento grids, editorial heroes, folder cards:** landing-page designs with gradients and lifting cards.
*   **Particle hearts:** particles are banned.
*   **`expandable-tabs`:** no tab roles; animates width.
*   **Circular theme reveal (35718):** its licence could not be verified, so the idea is adopted (§18.4) and the code is written from scratch.
*   **Other toasts and drawers:** our toaster and `vaul-svelte` already cover them.

## 18. The living board and motion (2026-12-22)

The feed was calm but plain: one column of identical cards and an empty right half. The home page becomes a board that shows what the team is doing, above and beside the same feed. Nothing here is decoration for its own sake: every colour comes from a link, a section or a person, and every module answers a question a returning member has.

### 18.1 Decisions

| Topic | Decision |
| :--- | :--- |
| React | None. 21st.dev motion is rewritten in Svelte; the React-free parts of `motion` are allowed (§18.5) |
| Scope | The app first, then izgah.com. The browser extensions are not part of this work |
| Home page | A living board (picks, the week, today, popular, people, sections) with the feed |
| Boldness | Colour from content, plenty of motion: tilting covers, cards that settle while scrolling, a card that flows into its page. No decorative gradients, neon glow, shimmer, particles or endless motion |

### 18.2 The home page

```
┌────────┬────────────────────────────┬────────────┐
│ rail   │ Feed                       │ TODAY      │
│        │ [share a link…           ] │ 5 links    │
│        │ ┌ PICKS ─────────┬ WEEK ─┐ │ 8 comments │
│        │ │  ◁  cover  ▷   │ ▪ ▪   │ │ POPULAR    │
│        │ │  note, curator │ ▪▪▪ ▪ │ │ 1 ▣ ────   │
│        │ └────────────────┴───────┘ │ 2 ▣ ────   │
│        │ All · Article · Video …    │ PEOPLE     │
│        │ Today ─────────── 5 links  │ ◉ ◉ ◉ ◉ ◉  │
│        │ ┌ wide cover ────────────┐ │ SECTIONS   │
│        │ └────────────────────────┘ │ ● ────     │
│        │ ┌ video ───┐ ┌ repo ─────┐ │ ● ────     │
└────────┴────────────────────────────┴────────────┘
```

*   **Grid:** container queries, not viewport queries. The main column is at most 760 px, the side column 272 to 320 px, and the side column shows when the container is at least 940 px wide. Below that its modules become one sideways-scrolling row between the board and the feed; there Popular ends after three rows and Sections after four, so the feed stays close.
*   **Reading pane:** opening an entry at ≥ 1280 px docks the pane, which narrows the container, so the side column gives way by itself; from about 1680 px both fit. While the pane is docked the modules are hidden rather than moved into the row, so the entry being read stays where it was.
*   **Order in the document:** heading, composer, board, side modules, filter, feed. The visual order follows it at every width.
*   **Section pages** keep the feed without a board.

Modules:

| Module | Shows | Behaviour |
| :--- | :--- | :--- |
| Picks deck | The last five picks as large covers with the curator's note | A native scroll-snap track with previous and next buttons, one marker per pick and arrow keys; it never moves by itself. Without picks it shows the week's most discussed link, and admins keep their hint |
| Week rhythm | One tile per link of the last seven days, stacked by day, in the link's own colour and motif, under the week's total | The day under the pointer or the focus replaces the total; a day that is on the page leads to its heading in the feed. Today's label is jade. Tiles thin out when a day has many links |
| Today | Links and comments so far, and who shared | Numbers change in place |
| Popular | Five links ranked by the last seven days' comments and likes, with small covers | Rows glide when the ranking changes |
| People | Up to five members by links shared this week | |
| Sections' week | Every section with links this week, by count | A bar in the section's tone; the row leads to the section |

### 18.3 Entry forms

Every entry reads in the same order: the link (its picture, then its facts, title and description), the person (avatar, name, time, sections, note), the actions. The document order is the visual order.

*   **Frame:** the card is a mat around its picture: 8 px of the card's own surface, tinted 8 % with the link's colour, then the picture with the concentric inner radius.
*   **Lead:** the first link of a day with a good wide image (stored at 1000 px or more) spans the column with the picture on top. A 1.91:1 cover is never cropped. A link whose picture is already large in the deck does not lead its day; it takes the split form.
*   **Split:** other wide entries put the picture at the start and the text beside it; under 560 px of card width the picture goes on top.
*   **Pair:** consecutive entries of one day without a wide image of their own (videos, repositories, social posts, small images, no image) stand side by side. `src/lib/feed/pack-rows.ts` only groups neighbours, so the order, `j`/`k` and the last-visit marker do not change. An odd run gives its first entry a row of its own, so a new link never moves the pairs below it.
*   **Çini tile:** a link without a picture gets a wall of tiles: one motif drawn from its domain (`src/lib/feed/cini.ts`), mirrored in both directions, in two flat tones of the site icon's colour, with the icon or the monogram on a plate in the middle. A site without an icon takes one of the eight avatar tones from its domain, as members do; a monochrome icon keeps neutral tiles. The same motif is the link's tile in the week rhythm.
*   **Repository:** a çini tile in the owner avatar's colour with that avatar on the plate; then `owner/name`, description, language, stars and topics.
*   **Video:** a 16:9 poster with letterbox bars trimmed at ingest, a play mark and the length.
*   **Social post:** the post's text set large instead of a picture.
*   **Badges** ("New", "Pick") sit on the picture, on a solid ground.
*   **Titles** drop the site name that many pages append ("… | Quanta Magazine"), as the facts line already names the site (`src/lib/format/title.ts`).
*   **Without a colour** of its own a link keeps a plain card and cool grey tiles.
*   The picture opens the entry: the reading pane where it docks, otherwise the resource page. The title still opens the site.

### 18.4 Motion

| Moment | Motion | Duration | Reduced |
| :--- | :--- | :--- | :--- |
| First load of the board | Modules rise, the week's tiles land day by day, the deck fans out; once per page load, never on Back | ≤ 700 ms in all | none |
| An entry scrolls into view | Rises by a few pixels and grows to its size, driven by the scroll position; it never fades, as an entry can rest at the edge | with the scroll | none |
| Deck | Covers turn towards the middle as they pass it, driven by the scroll position | with the scroll | flat covers |
| Cover under a fine pointer | Tilts by at most 5° and follows on a spring | spring | none |
| List highlight | Glides to the row under the pointer, fades out when it leaves | spring / 80 ms | static |
| Own new share | The composer folds, the card leaves it and lands in its place, with a jade trail behind it | 600 ms | appears in place |
| Any page to any page | The page changes with a short directional fade while the rail stays still; a link's cover and title flow into its page and back to where it was opened | 270 ms, 340 ms for the cover | none |
| Theme switch | The new theme opens as a circle from the control (`clip-path`) | 400 ms | none |

Rules:

1.  Entrance motion plays once, on the first load. Content never waits, invisible, for JavaScript.
2.  Typing, `j`/`k`, filters and ⌘K stay instant.
3.  Only `transform` and `opacity` animate, except the theme reveal.
4.  Nothing moves without a cause, and nothing loops except the loading trail.
5.  Every effect is off under the conditions in §10.

### 18.5 How motion is built

1.  **The platform first:** View Transitions, `@starting-style`, `animation-timeline`, scroll-snap. A browser without them shows the finished state.
2.  **Then Svelte:** `animate:flip`, transitions and the presets in `src/lib/motion`.
3.  **`motion` only for pointer and spring motion:** `springValue`, `styleEffect`, `hover`, `press`, `inView` and `scroll`, imported from `motion` and loaded after the page with `whenIdle`. They measured 12.2 kB gzip and have their own budget of 14 kB in `pnpm size`. Not used: `motion/react`, `animateLayout` (34.5 kB) and `drag` (17.6 kB), whose work View Transitions and scroll-snap already do.

### 18.6 Server data

*   `getFeedRailSummary` gains today's sharers, the seven-day series with each link's colour, covers for popular links, avatars for members and the sections' week. It stays uncached (izgah-ui-v3 §5).
*   The GitHub owner's avatar is stored through the site icon table under `github.com/<owner>`, with the same limits and 30-day refresh. No migration is needed.
*   Letterbox bars are trimmed from video posters before they are encoded.

## Verification

*   At every milestone: `pnpm lint`, `pnpm check`, `pnpm test`, `pnpm test:e2e`, `pnpm size`; `pnpm test:docker` when global styles, fonts, `vite.config.ts`, `app.html` or `hooks.server.ts` change (inline styles and `data:` placeholders under the CSP).
*   New unit tests: the hue sweep (§1), the cover decision, placeholder generation, metadata parsing from fixtures, section tone and icon validation.
*   The m15 colour comparison expects `rgb()` values; it emulates sRGB or converts before comparing, because the P3 block changes the computed value on wide-gamut screens.
*   A local screenshot kit renders every screen in light, dark, high contrast and reduced effects at 1440, 1024 and 390 px; the gallery is reviewed with the maintainer at each milestone.
*   By hand: a keyboard-only tour; the last two versions of Chrome, Firefox and Safari; iOS safe areas and toolbar tinting; every screen checked against the generated-UI tells and the craft signals in §16.

## Risks

*   **Taste (a third rejection).** The bans hold, richness comes from content, and choices are made from side-by-side candidates built from real components.
*   **Budgets.** Room is made before anything is added, and measured at every milestone.
*   **Poor preview images.** The cover decision, letterbox trimming and contained thumbnails on a tint.
*   **Colour clashes and contrast.** Clamped on the server, text only on light tints, neutral under high contrast and forced colours, a test over every hue.
*   **Performance.** Width variants, lazy loading, `content-visibility`, no `backdrop-filter` on list items, view-transition names only during a transition.
*   **Svelte actions.** A December 2026 Svelte release reportedly deprecates actions, which `use:enhance` depends on (unverified). v6 stays on the locked Svelte 5.59; release notes are read before any upgrade.
*   **Privacy and SSRF.** New fetches (manifests, root pages, owner avatars) go through `safe-fetch.ts` limits.
