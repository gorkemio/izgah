#!/usr/bin/env node
/**
 * Bundle budgets (docs/designs/izgah-ui-v6.md §11), measured on a production client build
 * (`vite build`): the JavaScript a browser loads to start the feed route and the app's total CSS,
 * both in gzip kilobytes (1 kB = 1000 bytes, as Vite reports them). Exits with 1 when a budget is
 * exceeded.
 *
 * Feed route JavaScript = Kit's client entry, `app.js`, the route's nodes (root layout, layouts,
 * page) and everything they import statically, plus the larger message catalogue, because the
 * browser loads exactly one at start-up (`loadActiveCatalog`). Dynamic imports that load later
 * (dialogs opened on demand, other routes) are not counted, except the motion springs, which load
 * once the feed is idle and have their own budget (izgah-ui-v6.md §18.5).
 *
 * Usage: node scripts/size-report.mjs [--route "/(app)"]
 */
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';
import { gzipSync } from 'node:zlib';

const CLIENT_DIR = '.svelte-kit/output/client';
const MANIFEST = path.join(CLIENT_DIR, '.vite/manifest.json');
const BUDGET_KB = { feedJs: 177.2, motion: 14, css: 60 };
const MOTION_MODULE = 'src/lib/motion/springs.ts';

const routeFlag = process.argv.indexOf('--route');
const routeId = routeFlag === -1 ? '/(app)' : process.argv[routeFlag + 1];

if (!existsSync(MANIFEST)) {
	console.error('No client build found. Run `vite build` first (`pnpm size` does both).');
	process.exit(1);
}

const manifest = JSON.parse(readFileSync(MANIFEST, 'utf8'));
// Kit generates the client app module next to its nodes; the folder moved between Kit versions
// (`.svelte-kit/generated/client-optimized/`, `.svelte-kit/generated/build/client-optimized/`).
const APP_MODULE = Object.keys(manifest).find((key) => key.endsWith('/client-optimized/app.js'));
if (!APP_MODULE || !existsSync(APP_MODULE)) {
	console.error('The client app module is missing from the build manifest.');
	process.exit(1);
}
const NODES_DIR = path.posix.join(path.posix.dirname(APP_MODULE), 'nodes');
const gzipCache = new Map();
const gzipBytes = (file) => {
	if (!gzipCache.has(file)) {
		gzipCache.set(file, gzipSync(readFileSync(path.join(CLIENT_DIR, file))).length);
	}
	return gzipCache.get(file);
};
const kb = (bytes) => (bytes / 1000).toFixed(1);

// The route dictionary in the generated app module: "/(app)": [~5,[2],[3]] means page node 5,
// layout nodes 2 (the root layout, node 0, is implied) and error nodes 3.
const appModule = readFileSync(APP_MODULE, 'utf8');
const escapedRoute = routeId.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const routeMatch = appModule.match(
	new RegExp(`"${escapedRoute}":\\s*\\[~?(\\d+)(?:,\\[([^\\]]*)\\])?`)
);
if (!routeMatch) {
	console.error(`Route ${routeId} not found in ${APP_MODULE}.`);
	process.exit(1);
}
const layoutNodes = (routeMatch[2] ?? '')
	.split(',')
	.map((value) => value.replace('~', '').trim())
	.filter(Boolean);
const nodeKeys = ['0', ...layoutNodes, routeMatch[1]].map((index) => `${NODES_DIR}/${index}.js`);

const entryKeys = Object.keys(manifest).filter(
	(key) => key.endsWith('@sveltejs/kit/src/runtime/client/entry.js') || key === APP_MODULE
);
const roots = [...entryKeys, ...nodeKeys];
for (const key of roots) {
	if (!manifest[key]) {
		console.error(`Manifest entry missing: ${key}`);
		process.exit(1);
	}
}

/** The files behind `keys` and everything they import statically. */
function staticFiles(keys) {
	const seen = new Set();
	const stack = [...keys];
	while (stack.length > 0) {
		const key = stack.pop();
		if (seen.has(key)) continue;
		seen.add(key);
		stack.push(...(manifest[key].imports ?? []));
	}
	return [...new Set([...seen].map((key) => manifest[key].file))];
}
const sumBytes = (files) => files.reduce((sum, file) => sum + gzipBytes(file), 0);

const routeFiles = staticFiles(roots);
const routeBytes = sumBytes(routeFiles);
const motionFiles = manifest[MOTION_MODULE]
	? staticFiles([MOTION_MODULE]).filter((file) => !routeFiles.includes(file))
	: [];

const catalogFiles = Object.values(manifest)
	.filter((entry) => /src\/lib\/i18n\/messages\/[a-z]+\.ts$/.test(entry.src ?? ''))
	.map((entry) => entry.file)
	.filter((file) => !routeFiles.includes(file));
const catalogBytes = Math.max(0, ...catalogFiles.map(gzipBytes));
const feedJsBytes = routeBytes + catalogBytes;

const assetsDir = path.join(CLIENT_DIR, '_app/immutable/assets');
const cssFiles = readdirSync(assetsDir)
	.filter((name) => name.endsWith('.css'))
	.map((name) => `_app/immutable/assets/${name}`);
const cssBytes = sumBytes(cssFiles);

console.log(
	`Route ${routeId}: nodes ${nodeKeys.map((key) => path.basename(key, '.js')).join(', ')}`
);
console.log(`  ${routeFiles.length} start-up chunks   ${kb(routeBytes)} kB gzip`);
console.log(
	catalogFiles.length > 0
		? `  message catalogue      ${kb(catalogBytes)} kB gzip (larger of ${catalogFiles.length}, loaded at start-up)`
		: '  message catalogue      bundled into the start-up chunks'
);
console.log('  largest chunks:');
for (const file of [...routeFiles].sort((a, b) => gzipBytes(b) - gzipBytes(a)).slice(0, 8)) {
	console.log(`    ${kb(gzipBytes(file)).padStart(6)} kB  ${file}`);
}

const rows = [
	['Feed route JavaScript', feedJsBytes, BUDGET_KB.feedJs],
	['Motion springs (idle)', sumBytes(motionFiles), BUDGET_KB.motion],
	[`Total CSS (${cssFiles.length} files)`, cssBytes, BUDGET_KB.css]
];
let failed = false;
console.log('');
for (const [label, bytes, budget] of rows) {
	const over = bytes / 1000 > budget;
	failed ||= over;
	const room = (budget - bytes / 1000).toFixed(1);
	console.log(
		`${over ? 'FAIL' : 'ok  '}  ${label.padEnd(26)} ${kb(bytes).padStart(6)} / ${budget} kB  (${over ? 'over by' : 'room'} ${room.replace('-', '')} kB)`
	);
}
process.exit(failed ? 1 : 0);
