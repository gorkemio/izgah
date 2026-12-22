/**
 * The demo library written by `pnpm seed:demo`: a small product team, its sections and about forty
 * links over eleven days. The links are real pages; the people, notes and comments are made up.
 */
import type { ContentType, ProviderMeta } from '#lib/types/domain.ts';
import type { CoverArt } from './art.ts';

/** `photo: false` members keep their initials, so both kinds of avatar show up. */
export const MEMBERS = [
	{ key: 'maya', name: 'Maya Chen', role: 'admin', photo: true },
	{ key: 'jonas', name: 'Jonas Weber', role: 'member', photo: true },
	{ key: 'priya', name: 'Priya Nair', role: 'member', photo: true },
	{ key: 'leo', name: 'Leo Martins', role: 'member', photo: false },
	{ key: 'aylin', name: 'Aylin Kaya', role: 'member', photo: true },
	{ key: 'sam', name: 'Sam Okafor', role: 'member', photo: true },
	{ key: 'elif', name: 'Elif Demir', role: 'admin', photo: true },
	{ key: 'noah', name: 'Noah Fischer', role: 'member', photo: false }
] as const;
export type MemberKey = (typeof MEMBERS)[number]['key'];

export const SECTIONS = [
	{
		slug: 'frontend',
		name: 'Frontend',
		description: 'Browsers, CSS, frameworks and the craft of the web.',
		tone: 1,
		icon: 'app-window'
	},
	{
		slug: 'design',
		name: 'Design',
		description: 'Interfaces, type, colour and design systems.',
		tone: 7,
		icon: 'palette'
	},
	{
		slug: 'ai-tools',
		name: 'AI tools',
		description: 'Models, agents and tools that help us ship.',
		tone: 6,
		icon: 'bot'
	},
	{
		slug: 'long-reads',
		name: 'Long reads',
		description: 'Essays and talks worth a quiet hour.',
		tone: 3,
		icon: 'book-open'
	},
	{
		slug: 'backend',
		name: 'Backend',
		description: 'Databases, APIs and the boring parts that keep things up.',
		tone: 4,
		icon: 'database'
	},
	{
		slug: 'tooling',
		name: 'Tooling',
		description: 'Editors, terminals, CI and everything around the code.',
		tone: 2,
		icon: 'terminal'
	}
] as const;
export type SectionKey = (typeof SECTIONS)[number]['slug'];

export interface DemoShare {
	url: string;
	type: ContentType;
	title: string;
	description: string;
	siteName: string;
	meta?: ProviderMeta;
	/** The generated picture; left out for links that have none. */
	art?: CoverArt;
	/** Estimated minutes of reading, for pages with text. */
	minutes?: number;
	author: MemberKey;
	note?: string;
	sections: SectionKey[];
	/** Days before today, and the hour of that day; today's hours are squeezed in before now. */
	day: number;
	hour: number;
	likes: number;
	comments?: [MemberKey, string][];
}

export const SHARES: DemoShare[] = [
	// Today
	{
		url: 'https://www.quantamagazine.org/undergraduate-upends-a-40-year-old-data-science-conjecture-20250210/',
		type: 'article',
		title: 'Undergraduate Upends a 40-Year-Old Data Science Conjecture',
		description:
			'A young computer scientist and two colleagues show that searches within data structures called hash tables can be much faster than previously deemed possible.',
		siteName: 'Quanta Magazine',
		art: 'arcs',
		minutes: 9,
		author: 'jonas',
		note: 'He had not read the paper that said it was impossible, so he just built it. Best thing I read this month.',
		sections: ['long-reads', 'backend'],
		day: 0,
		hour: 22.4,
		likes: 6,
		comments: [
			['sam', 'The part about not knowing the conjecture is my favourite.'],
			['maya', 'Reading group on Thursday?'],
			['jonas', 'Yes please. I will bring the paper.']
		]
	},
	{
		url: 'https://www.youtube.com/watch?v=wjZofJX0v4M',
		type: 'video',
		title: 'Transformers, the tech behind LLMs',
		description: 'A visual introduction to what happens inside a transformer.',
		siteName: 'YouTube',
		meta: { authorName: '3Blue1Brown', durationSeconds: 1634 },
		art: 'stage',
		author: 'priya',
		note: 'The clearest picture of embeddings I know.',
		sections: ['ai-tools', 'long-reads'],
		day: 0,
		hour: 20.6,
		likes: 5,
		comments: [['elif', 'The animations alone are worth it.']]
	},
	{
		url: 'https://github.com/ollama/ollama',
		type: 'repo',
		title: 'ollama/ollama',
		description: 'Get up and running with large language models locally.',
		siteName: 'GitHub',
		meta: { stars: 191000, language: 'Go', topics: ['llm', 'llama', 'gemma', 'golang'] },
		author: 'priya',
		note: 'Ran the new models on a laptop — surprisingly fast for summarising long PDFs.',
		sections: ['ai-tools'],
		day: 0,
		hour: 17.2,
		likes: 4,
		comments: [
			['maya', 'Does it run on the CI runners too?'],
			['priya', 'Only the small models; the 8B one needs a GPU runner.'],
			['noah', 'Tried it on my M2 last night. The quantised model is very usable.'],
			['sam', 'Could we use it for the release notes draft?'],
			['priya', 'I have a branch for that. Will share tomorrow.']
		]
	},
	{
		url: 'https://tailwindcss.com/blog/tailwindcss-v4',
		type: 'article',
		title: 'Tailwind CSS v4.0',
		description:
			'A ground-up rewrite: faster builds, CSS-first configuration and modern CSS features.',
		siteName: 'Tailwind CSS',
		art: 'type',
		minutes: 12,
		author: 'aylin',
		note: 'CSS-first config means our tokens can stay the single source. Big for us.',
		sections: ['frontend', 'design'],
		day: 0,
		hour: 13.1,
		likes: 5,
		comments: [['maya', 'And cascade layers instead of the old purge tricks.']]
	},
	{
		url: 'https://x.com/karpathy/status/1617979122625712128',
		type: 'social',
		title: 'The hottest new programming language is English',
		description: 'The hottest new programming language is English',
		siteName: 'X',
		meta: { authorName: 'Andrej Karpathy' },
		author: 'leo',
		note: 'Three years old and still the shortest summary of my week.',
		sections: ['ai-tools'],
		day: 0,
		hour: 9.3,
		likes: 3
	},
	// Yesterday
	{
		url: 'https://www.joshwcomeau.com/css/designing-shadows/',
		type: 'article',
		title: 'Designing Beautiful Shadows in CSS',
		description: 'Layered shadows, consistent light sources and colour-matched shadows.',
		siteName: 'Josh W. Comeau',
		art: 'window',
		minutes: 11,
		author: 'elif',
		note: 'Reference for the new elevation scale. The layered approach looks much softer.',
		sections: ['design', 'frontend'],
		day: 1,
		hour: 21.2,
		likes: 6,
		comments: [
			['aylin', 'Colour-matched shadows on dark mode look great.'],
			['elif', 'Yes, plain black disappears on our dark background.'],
			['leo', 'Added the three-layer version to the token build.']
		]
	},
	{
		url: 'https://github.com/sveltejs/svelte',
		type: 'repo',
		title: 'sveltejs/svelte',
		description: 'web development for the rest of us',
		siteName: 'GitHub',
		meta: { stars: 86000, language: 'JavaScript', topics: ['compiler', 'template', 'ui'] },
		author: 'leo',
		note: 'The attachments docs are up. No more action wrappers.',
		sections: ['frontend'],
		day: 1,
		hour: 18.7,
		likes: 4,
		comments: [
			['aylin', 'Are we moving the tooltips over?'],
			['leo', 'One by one, whenever we touch them.']
		]
	},
	{
		url: 'https://www.youtube.com/watch?v=PUv66718DII',
		type: 'video',
		title: 'Bret Victor - Inventing on Principle',
		description: 'A talk about creators, tools and the immediate connection they need.',
		siteName: 'YouTube',
		meta: { authorName: 'joshuacc', durationSeconds: 3247 },
		art: 'stage',
		author: 'sam',
		note: 'I watch this once a year.',
		sections: ['long-reads'],
		day: 1,
		hour: 17.9,
		likes: 5,
		comments: [['jonas', 'The jumping game demo still beats most of our tools.']]
	},
	{
		url: 'https://www.figma.com/blog/design-systems-102-how-to-build-your-design-system/',
		type: 'article',
		title: 'Design systems 102: How to build your design system',
		description: 'From an audit of what exists to tokens, components and governance.',
		siteName: 'Figma',
		art: 'arcs',
		minutes: 8,
		author: 'elif',
		note: 'Good primer for the design-system workshop on Friday.',
		sections: ['design'],
		day: 1,
		hour: 15.4,
		likes: 3
	},
	{
		url: 'https://sqlite.org/whentouse.html',
		type: 'web',
		title: 'Appropriate Uses For SQLite',
		description: 'When SQLite works well, and when a client/server database is a better fit.',
		siteName: 'SQLite',
		minutes: 7,
		author: 'jonas',
		note: 'For the next time someone asks why we need Postgres.',
		sections: ['backend'],
		day: 1,
		hour: 12.2,
		likes: 2
	},
	{
		url: 'https://github.com/astral-sh/uv',
		type: 'repo',
		title: 'astral-sh/uv',
		description: 'An extremely fast Python package and project manager, written in Rust.',
		siteName: 'GitHub',
		meta: { stars: 94000, language: 'Rust', topics: ['packaging', 'python', 'resolver', 'uv'] },
		author: 'noah',
		note: 'Switched the data scripts to uv — installs went from minutes to seconds.',
		sections: ['tooling'],
		day: 1,
		hour: 10.5,
		likes: 4,
		comments: [['sam', 'Same here. The lockfile alone was worth it.']]
	},
	{
		url: 'https://simonwillison.net/2025/Sep/18/agents/',
		type: 'article',
		title: 'I think “agent” may finally have a widely enough agreed upon definition',
		description: 'An LLM agent runs tools in a loop to achieve a goal.',
		siteName: 'Simon Willison’s Weblog',
		minutes: 5,
		author: 'priya',
		note: 'The clearest definition I have seen. Sharing for the AI reading group.',
		sections: ['ai-tools', 'long-reads'],
		day: 1,
		hour: 9.1,
		likes: 4,
		comments: [
			['noah', 'Short and precise. Bookmarked.'],
			['maya', 'Can we use this as the intro for the onboarding trail?']
		]
	},
	// Two days ago
	{
		url: 'https://developer.chrome.com/docs/web-platform/view-transitions',
		type: 'article',
		title: 'Smooth transitions with the View Transition API',
		description: 'Animate between DOM states and pages with a few lines of code.',
		siteName: 'Chrome for Developers',
		art: 'window',
		minutes: 6,
		author: 'maya',
		note: 'The shared-element example is exactly the card → detail motion we want.',
		sections: ['frontend', 'design'],
		day: 2,
		hour: 16.8,
		likes: 5,
		comments: [['leo', 'Works in every browser we support now.']]
	},
	{
		url: 'https://www.postgresql.org/docs/current/textsearch-controls.html',
		type: 'article',
		title: 'Controlling Text Search',
		description: 'Parsing documents, parsing queries, ranking results and highlighting matches.',
		siteName: 'PostgreSQL Documentation',
		minutes: 10,
		author: 'sam',
		note: 'ts_headline with the right options would give us search snippets for free.',
		sections: ['backend'],
		day: 2,
		hour: 14.3,
		likes: 2,
		comments: [
			['jonas', 'Watch the cost on long documents, it re-parses the text.'],
			['sam', 'Good point, we can cap the input to the first few KB.']
		]
	},
	{
		url: 'https://github.com/excalidraw/excalidraw',
		type: 'repo',
		title: 'excalidraw/excalidraw',
		description: 'Virtual whiteboard for sketching hand-drawn like diagrams',
		siteName: 'GitHub',
		meta: {
			stars: 138000,
			language: 'TypeScript',
			topics: ['canvas', 'collaboration', 'diagrams', 'drawing']
		},
		author: 'aylin',
		note: 'We could self-host this for the architecture sketches.',
		sections: ['tooling', 'design'],
		day: 2,
		hour: 11.6,
		likes: 3
	},
	// Three days ago
	{
		url: 'https://fly.io/blog/all-in-on-sqlite-litestream/',
		type: 'article',
		title: 'I’m All-In on Server-Side SQLite',
		description: 'Ben Johnson joins Fly.io to work on Litestream full time.',
		siteName: 'Fly',
		art: 'hills',
		minutes: 9,
		author: 'jonas',
		note: 'Even if we never switch, the part about latency changed how I think about N+1 queries.',
		sections: ['backend'],
		day: 3,
		hour: 20.1,
		likes: 4,
		comments: [['sam', 'The illustrations on this blog are something else.']]
	},
	{
		url: 'https://www.inkandswitch.com/essay/local-first/',
		type: 'article',
		title: 'Local-first software: you own your data, in spite of the cloud',
		description: 'Seven ideals for software that keeps your data on your devices.',
		siteName: 'Ink & Switch',
		art: 'hills',
		minutes: 15,
		author: 'maya',
		note: 'Long, but it is the essay the whole movement started from.',
		sections: ['long-reads'],
		day: 3,
		hour: 18.4,
		likes: 4
	},
	{
		url: 'https://www.youtube.com/watch?v=AdNJ3fydeao',
		type: 'video',
		title: 'Rich Harris - Rethinking reactivity',
		description: 'Why a compiler can do what a virtual DOM does, with less.',
		siteName: 'YouTube',
		meta: { authorName: 'You Gotta Love Frontend', durationSeconds: 2106 },
		art: 'stage',
		author: 'leo',
		note: 'Where it all started.',
		sections: ['frontend'],
		day: 3,
		hour: 17.3,
		likes: 3
	},
	{
		url: 'https://github.com/ghostty-org/ghostty',
		type: 'repo',
		title: 'ghostty-org/ghostty',
		description:
			'Ghostty is a fast, feature-rich, and cross-platform terminal emulator that uses platform-native UI and GPU acceleration.',
		siteName: 'GitHub',
		meta: { stars: 65000, language: 'Zig', topics: ['terminal', 'terminal-emulators', 'zig'] },
		author: 'noah',
		note: 'Third week with it, no complaints.',
		sections: ['tooling'],
		day: 3,
		hour: 13.9,
		likes: 3,
		comments: [
			['elif', 'Does it do splits?'],
			['noah', 'Yes, and it remembers them.']
		]
	},
	{
		url: 'https://www.anthropic.com/engineering/building-effective-agents',
		type: 'article',
		title: 'Building effective agents',
		description: 'Simple, composable patterns beat complex frameworks.',
		siteName: 'Anthropic',
		art: 'type',
		minutes: 10,
		author: 'priya',
		note: 'The workflow diagrams map one to one to what we built for triage.',
		sections: ['ai-tools'],
		day: 3,
		hour: 11.2,
		likes: 5,
		comments: [['noah', 'The advice to start without a framework saved us a week.']]
	},
	// Four days ago
	{
		url: 'https://en.wikipedia.org/wiki/%C4%B0znik_pottery',
		type: 'web',
		title: 'İznik pottery',
		description:
			'A decorated ceramic that was produced from the last quarter of the 15th century until the end of the 17th century.',
		siteName: 'Wikipedia',
		art: 'square',
		minutes: 15,
		author: 'aylin',
		note: 'Colour references for the empty states. Look at the cobalt and turquoise pairs.',
		sections: ['design'],
		day: 4,
		hour: 19.6,
		likes: 4,
		comments: [['elif', 'The tulip borders!']]
	},
	{
		url: 'https://github.com/drizzle-team/drizzle-orm',
		type: 'repo',
		title: 'drizzle-team/drizzle-orm',
		description: 'ORM for TypeScript that lets you know SQL.',
		siteName: 'GitHub',
		meta: { stars: 37000, language: 'TypeScript', topics: ['orm', 'postgresql', 'sql'] },
		author: 'sam',
		note: 'Release notes mention faster relational queries, relevant for the feed page.',
		sections: ['backend'],
		day: 4,
		hour: 12.4,
		likes: 2
	},
	// Five days ago
	{
		url: 'https://www.smashingmagazine.com/2021/03/complete-guide-accessible-front-end-components/',
		type: 'article',
		title: 'A Complete Guide To Accessible Front-End Components',
		description:
			'An up-to-date collection of accessible front-end components: accordions, form styles, dark mode, data charts and more.',
		siteName: 'Smashing Magazine',
		art: 'window',
		minutes: 15,
		author: 'elif',
		note: 'Our dialog already passes most of this; the date picker section is new to me.',
		sections: ['design', 'frontend'],
		day: 5,
		hour: 17.7,
		likes: 3
	},
	{
		url: 'https://www.youtube.com/watch?v=SxdOUGdseq4',
		type: 'video',
		title: '"Simple Made Easy" - Rich Hickey (2011)',
		description: 'Simple and easy are not the same thing, and the difference costs us later.',
		siteName: 'YouTube',
		meta: { authorName: 'Strange Loop Conference', durationSeconds: 3700 },
		art: 'stage',
		author: 'jonas',
		sections: ['long-reads', 'backend'],
		day: 5,
		hour: 15.2,
		likes: 5,
		comments: [['maya', 'Half of our review comments come from this talk.']]
	},
	{
		url: 'https://github.com/charmbracelet/gum',
		type: 'repo',
		title: 'charmbracelet/gum',
		description: 'A tool for glamorous shell scripts',
		siteName: 'GitHub',
		meta: { stars: 22000, language: 'Go', topics: ['bash', 'shell'] },
		author: 'noah',
		note: 'Our release script could use the confirm and spin commands.',
		sections: ['tooling'],
		day: 5,
		hour: 14.8,
		likes: 3
	},
	{
		url: 'https://ishadeed.com/article/css-container-style-queries/',
		type: 'article',
		title: 'CSS Container Style Queries',
		description: 'Style a component by a value set on its container.',
		siteName: 'Ahmad Shadeed',
		art: 'type',
		minutes: 8,
		author: 'maya',
		note: 'The card examples are close to our feed entry.',
		sections: ['frontend'],
		day: 5,
		hour: 10.9,
		likes: 2
	},
	// Six days ago
	{
		url: 'https://blog.cloudflare.com/how-we-built-pingora-the-proxy-that-connects-cloudflare-to-the-internet/',
		type: 'article',
		title: 'How we built Pingora, the proxy that connects Cloudflare to the Internet',
		description: 'A faster, more efficient and versatile proxy, written in Rust.',
		siteName: 'The Cloudflare Blog',
		art: 'bars',
		minutes: 10,
		author: 'sam',
		note: 'The connection reuse numbers are wild.',
		sections: ['backend'],
		day: 6,
		hour: 18.2,
		likes: 3,
		comments: [['jonas', 'And no worker processes. That explains a lot.']]
	},
	{
		url: 'https://github.com/huntabyte/shadcn-svelte',
		type: 'repo',
		title: 'huntabyte/shadcn-svelte',
		description: 'shadcn/ui, but for Svelte.',
		siteName: 'GitHub',
		meta: { stars: 9000, language: 'Svelte', topics: ['bits-ui', 'shadcn', 'svelte', 'sveltekit'] },
		author: 'aylin',
		note: 'Everything we restyled last sprint comes from here.',
		sections: ['frontend', 'design'],
		day: 6,
		hour: 13.5,
		likes: 4
	},
	{
		url: 'https://news.ycombinator.com/item?id=8863',
		type: 'web',
		title: 'My YC app: Dropbox - Throw away your USB drive',
		description: 'The original launch thread, including the famous comment about FTP.',
		siteName: 'Hacker News',
		author: 'leo',
		note: 'For when somebody says a feature is trivial.',
		sections: ['long-reads'],
		day: 6,
		hour: 11.1,
		likes: 5,
		comments: [
			['maya', 'Printing this for the wall.'],
			['sam', '“You can already build such a system yourself quite trivially.”']
		]
	},
	// Older
	{
		url: 'https://github.com/anthropics/claude-code',
		type: 'repo',
		title: 'anthropics/claude-code',
		description: 'An agentic coding tool that lives in your terminal.',
		siteName: 'GitHub',
		meta: { stars: 160000, language: 'TypeScript' },
		author: 'noah',
		note: 'The hooks docs answer most of the questions from yesterday’s standup.',
		sections: ['ai-tools', 'tooling'],
		day: 8,
		hour: 16.4,
		likes: 4,
		comments: [['priya', 'The permission modes section is the one to read first.']]
	},
	{
		url: 'https://www.nngroup.com/articles/ten-usability-heuristics/',
		type: 'article',
		title: '10 Usability Heuristics for User Interface Design',
		description: 'Ten general principles for interaction design.',
		siteName: 'Nielsen Norman Group',
		art: 'type',
		minutes: 8,
		author: 'elif',
		note: 'Checklist for the settings review.',
		sections: ['design'],
		day: 8,
		hour: 12.7,
		likes: 3
	},
	{
		url: 'https://www.youtube.com/watch?v=kMlkCYL9qo0',
		type: 'video',
		title: 'Svelte Origins: A JavaScript Documentary',
		description: 'How a small open-source project became a framework.',
		siteName: 'YouTube',
		meta: { authorName: 'CultRepo', durationSeconds: 1804 },
		art: 'stage',
		author: 'aylin',
		note: 'Lunch break watch.',
		sections: ['frontend', 'long-reads'],
		day: 9,
		hour: 13.3,
		likes: 3
	},
	{
		url: 'https://stripe.com/blog/online-migrations',
		type: 'article',
		title: 'Online migrations at scale',
		description: 'Dual writing, moving reads, moving writes, and removing old data.',
		siteName: 'Stripe',
		art: 'bars',
		minutes: 9,
		author: 'sam',
		note: 'The four-step pattern we should follow for the comments table.',
		sections: ['backend'],
		day: 9,
		hour: 10.2,
		likes: 4,
		comments: [['jonas', 'Step two is where we always cut corners.']]
	},
	{
		url: 'https://web.dev/articles/inp',
		type: 'article',
		title: 'Interaction to Next Paint (INP)',
		description: 'What INP measures and how to keep it low.',
		siteName: 'web.dev',
		art: 'bars',
		minutes: 9,
		author: 'maya',
		note: 'Our worst number on the search page. This explains why.',
		sections: ['frontend'],
		day: 10,
		hour: 15.8,
		likes: 2
	}
];

/** The curators' picks, newest first. */
export const PICKS: { url: string; curator: MemberKey; note: string; day: number; hour: number }[] =
	[
		{
			url: 'https://www.quantamagazine.org/undergraduate-upends-a-40-year-old-data-science-conjecture-20250210/',
			curator: 'maya',
			note: 'Read it before Thursday. A good reminder that nobody has to know it is impossible.',
			day: 0,
			hour: 23
		},
		{
			url: 'https://www.joshwcomeau.com/css/designing-shadows/',
			curator: 'elif',
			note: 'Our elevation scale comes from here. Start with this one if you touch a card.',
			day: 1,
			hour: 22
		},
		{
			url: 'https://www.youtube.com/watch?v=PUv66718DII',
			curator: 'maya',
			note: 'Everyone who joins the team watches this in the first week.',
			day: 1,
			hour: 18.5
		},
		{
			url: 'https://fly.io/blog/all-in-on-sqlite-litestream/',
			curator: 'elif',
			note: 'The best explanation of query latency we have in the library.',
			day: 3,
			hour: 21
		},
		{
			url: 'https://github.com/excalidraw/excalidraw',
			curator: 'elif',
			note: 'Use it for every architecture sketch, so we can edit each other’s drawings.',
			day: 2,
			hour: 13
		}
	];
