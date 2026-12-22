import { describe, expect, it } from 'vitest';
import { gateDelay } from '../../src/lib/client/skeleton-gate.svelte';

describe('gateDelay', () => {
	it('waits before a skeleton shows, so a short wait never shows one', () => {
		expect(gateDelay(true, 0)).toBe(120);
	});

	it('keeps a skeleton long enough to be seen', () => {
		expect(gateDelay(false, 50)).toBe(330);
	});

	it('takes it away at once after a long wait', () => {
		expect(gateDelay(false, 2000)).toBe(0);
	});
});
