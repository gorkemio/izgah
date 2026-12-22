# Third-party notices

Izgah bundles the following third-party assets and source code. Their licenses apply to those files only.

| Component                                                                                  | Where                     | License                   |
| :----------------------------------------------------------------------------------------- | :------------------------ | :------------------------ |
| [Geist](https://github.com/vercel/geist-font) (via `@fontsource-variable/geist`)           | web app, extensions, site | SIL Open Font License 1.1 |
| [shadcn-svelte](https://github.com/huntabyte/shadcn-svelte) components, copied and adapted | `src/lib/components/ui/`  | MIT                       |
| [Lucide](https://github.com/lucide-icons/lucide) icons (via `@lucide/svelte`)              | web app, extensions, site | ISC                       |

The Geist font files are unmodified. The full text of the SIL Open Font License for Geist is in [`site/assets/fonts/OFL.txt`](./site/assets/fonts/OFL.txt) and [`extensions/public/OFL.txt`](./extensions/public/OFL.txt).

## Adapted components

These components were found through [21st.dev](https://21st.dev) and rewritten in Svelte from their upstream source under its licence (izgah-ui-v6.md §17). Each file names its source in its header comment.

| Component          | Upstream source                                                                                               | License                               | Found via                                                                                                          | Izgah file                                         |
| :----------------- | :------------------------------------------------------------------------------------------------------------ | :------------------------------------ | :----------------------------------------------------------------------------------------------------------------- | :------------------------------------------------- |
| Segmented control  | [ddoemonn/interior](https://github.com/ddoemonn/interior) `components/interior/segmented-control.tsx`         | MIT, Copyright (c) 2026 ozzy          | [21st.dev/@ddoemonn/components/segmented-control](https://21st.dev/@ddoemonn/components/segmented-control)         | `src/lib/components/ui/segmented/segmented.svelte` |
| Sliding tabs       | [xevrion/ui-lab](https://github.com/xevrion/ui-lab) `src/lab/components/sliding-tabs.tsx`                     | MIT, Copyright (c) 2026 Yash Bavadiya | [21st.dev/@xevrion/components/xevrion-sliding-tabs](https://21st.dev/@xevrion/components/xevrion-sliding-tabs)     | `src/lib/components/ui/nav-tabs/nav-tabs.svelte`   |
| Blur-up image      | [ddoemonn/interior](https://github.com/ddoemonn/interior) `components/interior/blur-up-image.tsx`             | MIT, Copyright (c) 2026 ozzy          | The same library as the segmented control; it has no 21st.dev page of its own                                      | `src/lib/components/media/MediaFrame.svelte`       |
| Tilt               | [ibelick/motion-primitives](https://github.com/ibelick/motion-primitives) `components/core/tilt.tsx`          | MIT, Copyright (c) 2024 ibelick       | [21st.dev/@ibelick/components/tilt](https://21st.dev/@ibelick/components/tilt)                                     | `src/lib/motion/springs.ts`                        |
| Coverflow carousel | [educlopez/smoothui](https://github.com/educlopez/smoothui) `packages/smoothui/components/coverflow-carousel` | MIT, Copyright (c) 2024 Eduardo Calvo | [21st.dev/@educalvolpz/components/coverflow-carousel](https://21st.dev/@educalvolpz/components/coverflow-carousel) | `src/lib/components/home/PickDeck.svelte`          |
| Leaderboard        | [xevrion/ui-lab](https://github.com/xevrion/ui-lab) `src/lab/components/leaderboard.tsx`                      | MIT, Copyright (c) 2026 Yash Bavadiya | [21st.dev/@xevrion/components/xevrion-leaderboard](https://21st.dev/@xevrion/components/xevrion-leaderboard)       | `src/lib/components/home/PopularLinks.svelte`      |
| Bar chart          | [xevrion/ui-lab](https://github.com/xevrion/ui-lab) `src/lab/components/bar-chart.tsx`                        | MIT, Copyright (c) 2026 Yash Bavadiya | [21st.dev/@xevrion/components/xevrion-bar-chart](https://21st.dev/@xevrion/components/xevrion-bar-chart)           | `src/lib/components/home/WeekRhythm.svelte`        |

The MIT License applies to the adapted portions, with the copyright lines above:

> Permission is hereby granted, free of charge, to any person obtaining a copy of this software and associated documentation files (the "Software"), to deal in the Software without restriction, including without limitation the rights to use, copy, modify, merge, publish, distribute, sublicense, and/or sell copies of the Software, and to permit persons to whom the Software is furnished to do so, subject to the following conditions:
>
> The above copyright notice and this permission notice shall be included in all copies or substantial portions of the Software.
>
> THE SOFTWARE IS PROVIDED "AS IS", WITHOUT WARRANTY OF ANY KIND, EXPRESS OR IMPLIED, INCLUDING BUT NOT LIMITED TO THE WARRANTIES OF MERCHANTABILITY, FITNESS FOR A PARTICULAR PURPOSE AND NONINFRINGEMENT. IN NO EVENT SHALL THE AUTHORS OR COPYRIGHT HOLDERS BE LIABLE FOR ANY CLAIM, DAMAGES OR OTHER LIABILITY, WHETHER IN AN ACTION OF CONTRACT, TORT OR OTHERWISE, ARISING FROM, OUT OF OR IN CONNECTION WITH THE SOFTWARE OR THE USE OR OTHER DEALINGS IN THE SOFTWARE.

Other interaction ideas from 21st.dev that have no adopted source were written from scratch.

Runtime npm dependencies keep their own licenses; see each package in `node_modules` or `pnpm licenses list`.
