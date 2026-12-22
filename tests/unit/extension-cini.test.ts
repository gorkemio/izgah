import fs from 'node:fs';
import path from 'node:path';
import { build } from 'esbuild';
import sharp from 'sharp';
import { describe, expect, it } from 'vitest';
import { linkMotif, motifOf, MOTIFS } from '../../src/lib/feed/cini';
import { avatarTone, initials } from '../../src/lib/format/avatar';
import { SECTION_ICONS } from '../../src/lib/sections/icons';
import { extractImageColours } from '../../src/lib/server/media/colour';

/**
 * Loads a module of the extensions without their tsconfig.json: that one extends a file which only
 * exists after `pnpm install` in extensions/, and this suite also runs without it (CI's Core job).
 */
async function load<T>(file: string): Promise<T> {
	const { outputFiles } = await build({
		entryPoints: [path.resolve(file)],
		bundle: true,
		format: 'esm',
		write: false,
		tsconfigRaw: {}
	});
	const code = Buffer.from(outputFiles[0].contents).toString('base64');
	return import(/* @vite-ignore */ `data:text/javascript;base64,${code}`) as Promise<T>;
}

const extension = await load<typeof import('../../extensions/src/lib/cini')>(
	'extensions/src/lib/cini.ts'
);
const { iconTint } = await load<typeof import('../../extensions/src/lib/page-icon')>(
	'extensions/src/lib/page-icon.ts'
);

const read = (file: string) => fs.readFileSync(path.resolve(file), 'utf8');

/** The mask of every motif in a stylesheet. */
function motifShapes(file: string): Map<string, string> {
	return new Map(
		[...read(file).matchAll(/\[data-motif='(\w+)'\]\s*\{\s*--motif:\s*(url\([^\n]+\));/g)].map(
			(match) => [match[1], match[2]]
		)
	);
}

/** The extensions are packaged on their own and carry copies (izgah-ui-v6.md §8). */
describe('the extensions draw links, sections and members as the app does', () => {
	it('gives the same motif, tone and initials', () => {
		expect(extension.MOTIFS).toEqual(MOTIFS);
		for (let index = 0; index < 200; index += 1) {
			const key = `Site-${index}.example`;
			expect(extension.motifOf(key)).toBe(motifOf(key));
			expect(extension.toneOf(key)).toBe(avatarTone(key));
		}
		for (const name of ['Priya Nair', 'maya', '  ılgaz  can  demir ', '', 'ışık']) {
			for (const locale of ['tr', 'en']) {
				expect(extension.initials(name, locale)).toBe(initials(name, locale));
			}
		}
	});

	it('gives a link the motif it gets in the feed', () => {
		const links = [
			['https://www.example.com/a/b', 'example.com', 'article'],
			['https://github.com/sveltejs/svelte', 'github.com', 'repo'],
			['https://gitlab.com/inkscape/inkscape', 'gitlab.com', 'repo'],
			['https://github.com/sveltejs', 'github.com', 'article']
		] as const;
		for (const [canonicalUrl, domain, contentType] of links) {
			expect(extension.displayHost(canonicalUrl)).toBe(domain);
			expect(extension.linkMotif(canonicalUrl)).toBe(
				linkMotif({ domain, contentType, canonicalUrl })
			);
		}
		expect(extension.linkMotif('not an address')).toBe(motifOf(''));
	});

	it('draws the same shapes', () => {
		const shapes = motifShapes('src/lib/styles/components.css');
		expect([...shapes.keys()].sort()).toEqual([...MOTIFS].sort());
		expect(motifShapes('extensions/src/styles/cini.css')).toEqual(shapes);
		expect(extension.SECTION_ICONS).toEqual([...SECTION_ICONS]);
		expect(read('extensions/public/section-icons.svg')).toBe(read('src/lib/sections/icons.svg'));
	});

	it('takes nearly the colour the server takes from an icon', async () => {
		const icon = (body: string) =>
			Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="32" height="32">${body}</svg>`);
		const square = (fill: string) => `<rect width="32" height="32" fill="${fill}"/>`;
		const mark = '<circle cx="16" cy="16" r="7" fill="#fff"/>';
		for (const fill of ['#ff3e00', '#0b57d0', '#1db954', '#8b5cf6', '#e11d48']) {
			const svg = icon(square(fill) + mark);
			const { accent } = await extractImageColours(svg);
			const tint = iconTint(await sharp(svg).ensureAlpha().raw().toBuffer());
			const [chroma, hue] = tint!
				.match(/^oklch\(0\.6 ([\d.]+) (\d+)\)$/)!
				.slice(1)
				.map(Number);
			const distance = Math.abs(hue - accent!.hue) % 360;
			expect(Math.min(distance, 360 - distance), fill).toBeLessThanOrEqual(12);
			expect(chroma).toBeGreaterThan(0.03);
			expect(chroma).toBeLessThanOrEqual(0.14);
		}
		for (const body of [square('#111') + mark, square('#8a8a8a'), '']) {
			const svg = icon(body);
			expect((await extractImageColours(svg)).accent).toBeNull();
			expect(iconTint(await sharp(svg).ensureAlpha().raw().toBuffer())).toBeNull();
		}
	});
});
