/**
 * Writes src/lib/sections/icons.svg, the sprite behind SectionMark, from the installed Lucide icons,
 * and the same file for the browser extensions, which are packaged on their own. A sprite keeps the
 * icon set out of the page's JavaScript. Run it after changing the list in src/lib/sections/icons.ts
 * (and SECTION_ICONS in extensions/src/lib/cini.ts): node scripts/build-section-icons.mjs
 */
import { readFile, writeFile } from 'node:fs/promises';

const root = new URL('../', import.meta.url);
const list = await readFile(new URL('src/lib/sections/icons.ts', root), 'utf8');
const names = [...list.matchAll(/^\t'([a-z0-9-]+)',?$/gm)].map((match) => match[1]);
if (names.length === 0) throw new Error('No icon names found in src/lib/sections/icons.ts.');

const symbols = await Promise.all(
	names.map(async (name) => {
		const source = await readFile(
			new URL(`node_modules/@lucide/svelte/dist/icons/${name}.svelte`, root),
			'utf8'
		);
		const data = source.match(/__iconData = (\{.*\});/);
		if (!data) throw new Error(`Lucide icon "${name}" has an unexpected format.`);
		const shapes = JSON.parse(data[1]).node.map(
			([tag, attributes]) =>
				`<${tag} ${Object.entries(attributes)
					.map(([key, value]) => `${key}="${value}"`)
					.join(' ')}/>`
		);
		return `<symbol id="${name}" viewBox="0 0 24 24">${shapes.join('')}</symbol>`;
	})
);

const sprite = `<!-- Lucide icons (ISC, https://lucide.dev/license); built by scripts/build-section-icons.mjs -->\n<svg xmlns="http://www.w3.org/2000/svg">\n${symbols.join('\n')}\n</svg>\n`;
for (const target of ['src/lib/sections/icons.svg', 'extensions/public/section-icons.svg']) {
	await writeFile(new URL(target, root), sprite);
}
console.log(`section icons: ${names.length}`);
