/**
 * Runs `callback` once the browser is idle, and after `timeout` ms at the latest; where idle
 * callbacks are missing, after a short delay. Returns a cancel function, so an `$effect` can return
 * it directly. Used to load parts that stay out of the first page load (izgah-ui-v6.md §11).
 */
export function whenIdle(callback: () => void, timeout = 4000): () => void {
	if (typeof requestIdleCallback === 'function') {
		const id = requestIdleCallback(() => callback(), { timeout });
		return () => cancelIdleCallback(id);
	}
	const timer = setTimeout(callback, 2000);
	return () => clearTimeout(timer);
}
