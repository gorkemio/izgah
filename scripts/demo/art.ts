/**
 * Generated pictures for the demo library: covers, video posters, site icons and member portraits.
 * Flat shapes in a few solid colours (no gradients, no external assets), so screenshots of the demo
 * never contain anybody else's images.
 */
import sharp from 'sharp';

export type CoverArt = 'arcs' | 'bars' | 'hills' | 'square' | 'stage' | 'type' | 'window';

interface Palette {
	ground: string;
	light: string;
	deep: string;
	accent: string;
	paper: string;
}

const PALETTES: readonly Palette[] = [
	{ ground: '#1d3f8f', light: '#7fc4d6', deep: '#12275c', accent: '#e8603c', paper: '#f6f3ea' },
	{ ground: '#ee6a4d', light: '#ffc9b3', deep: '#7a1f2b', accent: '#f7d65a', paper: '#fdf1e7' },
	{ ground: '#efb32c', light: '#fbe3a1', deep: '#1f3d36', accent: '#d2512a', paper: '#fff8e4' },
	{ ground: '#1f5a43', light: '#9fd3b0', deep: '#0e2c21', accent: '#eda43c', paper: '#f3ecd8' },
	{ ground: '#50307a', light: '#c7a9ea', deep: '#27133f', accent: '#f08a74', paper: '#f8e9e4' },
	{ ground: '#2b8a9b', light: '#a7dde0', deep: '#103d49', accent: '#f2b84b', paper: '#eef7f3' },
	{ ground: '#c93f63', light: '#f6b8c4', deep: '#4e1230', accent: '#5bb5a9', paper: '#fdeeee' }
];

const SANS = "'Helvetica Neue', Helvetica, Arial, sans-serif";

function hash(text: string): number {
	let value = 2166136261;
	for (const char of text) {
		value = Math.imul(value ^ char.codePointAt(0)!, 16777619) >>> 0;
	}
	return value;
}

/** A small deterministic sequence, so every run draws the same pictures. */
function sequence(seed: string): () => number {
	let state = hash(seed) || 1;
	return () => {
		state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
		return state / 2 ** 32;
	};
}

function pick<T>(items: readonly T[], random: () => number): T {
	return items[Math.floor(random() * items.length)]!;
}

function escapeXml(text: string): string {
	return text
		.replaceAll('&', '&amp;')
		.replaceAll('<', '&lt;')
		.replaceAll('>', '&gt;')
		.replaceAll('"', '&quot;');
}

function wrapWords(text: string, width: number, maxLines: number): string[] {
	const lines: string[] = [];
	let line = '';
	for (const word of text.split(/\s+/)) {
		if (line && `${line} ${word}`.length > width) {
			lines.push(line);
			line = word;
		} else {
			line = line ? `${line} ${word}` : word;
		}
	}
	if (line) lines.push(line);
	if (lines.length <= maxLines) return lines;
	return [...lines.slice(0, maxLines - 1), `${lines[maxLines - 1]}…`];
}

function textLines(
	lines: string[],
	x: number,
	y: number,
	size: number,
	fill: string,
	weight = 700
): string {
	return lines
		.map(
			(line, i) =>
				`<text x="${x}" y="${y + i * size * 1.12}" font-family="${SANS}" font-size="${size}" font-weight="${weight}" letter-spacing="${-size / 48}" fill="${fill}">${escapeXml(line)}</text>`
		)
		.join('');
}

interface CoverInput {
	seed: string;
	title: string;
	siteName: string;
}

type Drawing = (input: CoverInput, colours: Palette, random: () => number) => string;

/** Quarter circles turned at random on a 6 × 3 grid. */
const arcs: Drawing = (_, c, random) => {
	const cell = 210;
	const fills = [c.light, c.deep, c.accent, c.paper];
	let shapes = '';
	for (let row = 0; row < 3; row++) {
		for (let column = 0; column < 6; column++) {
			const x = column * cell - 30;
			const y = row * cell;
			const turn = Math.floor(random() * 4) * 90;
			const centre = `${x + cell / 2} ${y + cell / 2}`;
			shapes += `<rect x="${x}" y="${y}" width="${cell + 1}" height="${cell + 1}" fill="${pick([c.ground, c.ground, c.deep, c.paper], random)}"/>`;
			shapes += `<path transform="rotate(${turn} ${centre})" d="M${x} ${y}h${cell}a${cell} ${cell} 0 0 1 -${cell} ${cell}z" fill="${pick(fills, random)}"/>`;
			if (random() < 0.35) {
				shapes += `<circle cx="${x + cell / 2}" cy="${y + cell / 2}" r="${cell * 0.18}" fill="${pick(fills, random)}"/>`;
			}
		}
	}
	return shapes;
};

/** Layered hills under a flat sun. */
const hills: Drawing = (_, c, random) => {
	const sunX = 260 + random() * 640;
	const layers = [c.light, c.accent, c.deep];
	let shapes = `<rect width="1200" height="630" fill="${c.ground}"/><circle cx="${sunX}" cy="230" r="120" fill="${c.paper}"/>`;
	layers.forEach((fill, i) => {
		const base = 330 + i * 100;
		const points = Array.from({ length: 5 }, () => base + (random() - 0.5) * 150);
		let path = `M0 ${points[0]}`;
		for (let p = 1; p < points.length; p++) {
			const x = p * 300;
			path += ` C${x - 150} ${points[p - 1]} ${x - 150} ${points[p]} ${x} ${points[p]}`;
		}
		shapes += `<path d="${path} V630 H0Z" fill="${fill}"/>`;
	});
	return shapes;
};

/** An app window with a sidebar and a few blocks. */
const windowArt: Drawing = (_, c, random) => {
	let shapes = `<rect width="1200" height="630" fill="${c.ground}"/><rect x="170" y="90" width="1030" height="560" rx="22" fill="${c.paper}"/><path d="M192 90h1008v64H170v-42a22 22 0 0 1 22-22z" fill="${c.deep}"/>`;
	shapes += [0, 1, 2]
		.map((i) => `<circle cx="${212 + i * 34}" cy="122" r="9" fill="${c.light}"/>`)
		.join('');
	for (let i = 0; i < 6; i++) {
		shapes += `<rect x="212" y="${196 + i * 52}" width="${110 + random() * 70}" height="18" rx="9" fill="${i === 1 ? c.accent : c.light}"/>`;
	}
	for (let i = 0; i < 3; i++) {
		const x = 450 + i * 240;
		shapes += `<rect x="${x}" y="196" width="212" height="150" rx="14" fill="${[c.accent, c.ground, c.light][i]}"/>`;
		shapes += `<rect x="${x}" y="368" width="${120 + random() * 80}" height="18" rx="9" fill="${c.deep}"/>`;
		shapes += `<rect x="${x}" y="402" width="${150 + random() * 60}" height="14" rx="7" fill="${c.light}"/>`;
		shapes += `<rect x="${x}" y="450" width="212" height="180" rx="14" fill="${[c.light, c.deep, c.ground][i]}"/>`;
	}
	return shapes;
};

/** A bar chart with one bar set apart. */
const bars: Drawing = (_, c, random) => {
	const highlighted = 3 + Math.floor(random() * 6);
	let shapes = `<rect width="1200" height="630" fill="${c.ground}"/><rect y="520" width="1200" height="110" fill="${c.deep}"/>`;
	for (let i = 0; i < 11; i++) {
		const height = 90 + random() * 330;
		shapes += `<rect x="${96 + i * 94}" y="${520 - height}" width="66" height="${height}" fill="${i === highlighted ? c.accent : i % 2 ? c.light : c.paper}"/>`;
	}
	return shapes;
};

/** The title in large type, as many sites do. */
const type: Drawing = ({ title, siteName }, c, random) => {
	const dark = random() < 0.6;
	const lines = wrapWords(title, 20, 3);
	return `<rect width="1200" height="630" fill="${dark ? c.deep : c.paper}"/><rect x="1080" width="120" height="630" fill="${c.ground}"/><circle cx="1080" cy="${160 + random() * 320}" r="92" fill="${c.accent}"/>${textLines([siteName], 90, 132, 34, dark ? c.light : c.ground, 600)}${textLines(lines, 90, 300, 84, dark ? c.paper : c.deep)}`;
};

/** A square picture: a glazed tile. */
const square: Drawing = (_, c) => {
	const petal = `<path d="M0 -58C46 -108 46 -190 0 -236C-46 -190 -46 -108 0 -58Z" fill="${c.ground}"/><circle cy="-150" r="22" fill="${c.accent}"/>`;
	const petals = Array.from(
		{ length: 8 },
		(_unused, i) => `<g transform="rotate(${i * 45})">${petal}</g>`
	);
	return `<rect width="600" height="600" fill="${c.paper}"/><g transform="translate(300 300)">${petals.join('')}<circle r="52" fill="${c.light}"/><circle r="24" fill="${c.deep}"/></g><path d="M0 0h110a110 110 0 0 1 -110 110zM600 0v110a110 110 0 0 1 -110 -110zM0 600v-110a110 110 0 0 1 110 110zM600 600h-110a110 110 0 0 1 110 -110z" fill="${c.light}"/>`;
};

/** A speaker on a stage beside a short title. */
const stage: Drawing = ({ title }, c, random) => {
	const x = 940 + random() * 40;
	const lines = wrapWords(title.split(/ [-–—] /).at(-1)!, 13, 3);
	return `<rect width="1280" height="720" fill="${c.ground}"/><circle cx="${x}" cy="360" r="300" fill="${c.light}"/><path d="M${x - 230} 720c0 -190 90 -270 230 -270s230 80 230 270z" fill="${c.deep}"/><circle cx="${x}" cy="318" r="112" fill="${c.paper}"/><path d="M${x - 118} 306c0 -92 52 -136 118 -136s118 44 118 136c-40 -10 -60 -40 -76 -66c-40 40 -100 58 -160 66z" fill="${c.deep}"/>${textLines(lines, 80, 260, 96, c.paper, 800)}<rect x="80" y="610" width="150" height="14" fill="${c.accent}"/>`;
};

const DRAWINGS: Record<CoverArt, { draw: Drawing; width: number; height: number }> = {
	arcs: { draw: arcs, width: 1200, height: 630 },
	bars: { draw: bars, width: 1200, height: 630 },
	hills: { draw: hills, width: 1200, height: 630 },
	square: { draw: square, width: 600, height: 600 },
	stage: { draw: stage, width: 1280, height: 720 },
	type: { draw: type, width: 1200, height: 630 },
	window: { draw: windowArt, width: 1200, height: 630 }
};

function render(width: number, height: number, shapes: string): Promise<Buffer> {
	return sharp(
		Buffer.from(
			`<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">${shapes}</svg>`
		)
	)
		.png()
		.toBuffer();
}

export function drawCover(art: CoverArt, input: CoverInput): Promise<Buffer> {
	const { draw, width, height } = DRAWINGS[art];
	const colours = PALETTES[hash(input.seed) % PALETTES.length]!;
	return render(width, height, draw(input, colours, sequence(input.seed)));
}

/** A site icon: the first letter on a rounded ground. */
export function drawSiteIcon(domain: string): Promise<Buffer> {
	const c = PALETTES[hash(domain) % PALETTES.length]!;
	const letter = escapeXml(domain[0]!.toUpperCase());
	return render(
		64,
		64,
		`<rect width="64" height="64" rx="14" fill="${c.ground}"/><text x="32" y="45" text-anchor="middle" font-family="${SANS}" font-size="38" font-weight="800" fill="${c.paper}">${letter}</text>`
	);
}

/** A repository owner's avatar: two mirrored shapes. */
export function drawOwnerIcon(owner: string): Promise<Buffer> {
	const c = PALETTES[hash(`owner:${owner}`) % PALETTES.length]!;
	const random = sequence(owner);
	const half = pick(
		[
			`<path d="M80 24a56 56 0 0 0 0 112z" fill="${c.light}"/>`,
			`<path d="M80 20L24 80h56zM80 140L24 80h56z" fill="${c.light}"/>`,
			`<path d="M80 32H40v40h40zM80 88H28v40h52z" fill="${c.light}"/>`,
			`<path d="M80 24C40 24 24 56 24 80h56zM80 136c-24 0-40-16-40-40h40z" fill="${c.light}"/>`
		],
		random
	);
	return render(
		160,
		160,
		`<rect width="160" height="160" fill="${c.ground}"/>${half}<g transform="matrix(-1 0 0 1 160 0)">${half}</g><circle cx="80" cy="80" r="16" fill="${c.accent}"/>`
	);
}

const SKIN = ['#f1c7a5', '#d9a06f', '#a8683f', '#7a4a2b', '#f5d5bb'] as const;
const HAIR = ['#2b1d16', '#5a3420', '#1c1c22', '#8c5a2b', '#3b2a4a'] as const;

/** A flat portrait of a member who does not exist. */
export function drawPortrait(name: string): Promise<Buffer> {
	const c = PALETTES[hash(name) % PALETTES.length]!;
	const random = sequence(name);
	const skin = pick(SKIN, random);
	const hair = pick(HAIR, random);
	const style = pick(
		[
			// Short hair.
			`<path d="M88 116c0-52 32-76 68-76s68 24 68 76c-22-6-34-22-44-38c-22 24-56 34-92 38z" fill="${hair}"/>`,
			// Long hair behind the face.
			`<path d="M156 34c-52 0-80 34-80 84v96h36v-90c30-6 54-18 70-38c10 16 24 28 42 34v94h12v-96c0-50-28-84-80-84z" fill="${hair}"/>`,
			// A bun.
			`<circle cx="156" cy="30" r="24" fill="${hair}"/><path d="M90 112c0-46 30-68 66-68s66 22 66 68c-40-6-92-6-132 0z" fill="${hair}"/>`,
			// Curls.
			`<g fill="${hair}"><circle cx="104" cy="92" r="28"/><circle cx="126" cy="62" r="30"/><circle cx="160" cy="52" r="32"/><circle cx="194" cy="66" r="29"/><circle cx="210" cy="96" r="26"/></g>`
		],
		random
	);
	return render(
		312,
		312,
		`<rect width="312" height="312" fill="${c.light}"/><path d="M40 312c0-70 48-104 116-104s116 34 116 104z" fill="${c.ground}"/><path d="M130 176h52v44a26 26 0 0 1-52 0z" fill="${skin}"/><ellipse cx="156" cy="132" rx="58" ry="66" fill="${skin}"/>${style}`
	);
}
