import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = path.resolve(import.meta.dirname, '../..');
const UI = path.join(ROOT, 'src/lib/components/ui');

/** The kit components `src/app.css` keeps out of Tailwind's scan. */
function skippedComponents(): string[] {
	const css = fs.readFileSync(path.join(ROOT, 'src/app.css'), 'utf8');
	return [...css.matchAll(/@source not '\.\/lib\/components\/ui\/\{([^}]+)\}'/g)].flatMap(
		([, list]) => list.split(',')
	);
}

function sourceFiles(folder: string): string[] {
	return fs
		.readdirSync(folder, { recursive: true, encoding: 'utf8' })
		.filter((name) => /\.(svelte|ts)$/.test(name))
		.map((name) => path.join(folder, name));
}

describe('Tailwind sources', () => {
	const skipped = skippedComponents();

	it('names only components that exist', () => {
		expect(skipped.length).toBeGreaterThan(0);
		expect(skipped.filter((name) => !fs.existsSync(path.join(UI, name)))).toEqual([]);
	});

	it('never skips a component that a page or a used component imports', () => {
		const skippedFolders = skipped.map((name) => path.join(UI, name) + path.sep);
		const importers = sourceFiles(path.join(ROOT, 'src')).filter(
			(file) => !skippedFolders.some((folder) => file.startsWith(folder))
		);
		const used = new Set<string>();
		for (const file of importers) {
			for (const [, name] of fs
				.readFileSync(file, 'utf8')
				.matchAll(/components\/ui\/([a-z-]+)\//g)) {
				used.add(name);
			}
		}
		expect(skipped.filter((name) => used.has(name))).toEqual([]);
	});
});
