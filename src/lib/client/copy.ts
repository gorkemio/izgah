/*
 * Copying text (docs/designs/izgah-ui-v6.md §17.2). Browsers offer the Clipboard API only on secure
 * origins; an instance on a plain HTTP address in a home or office network copies by selection.
 *
 * Adapted from ddoemonn/interior components/interior/copy-button.tsx (MIT, © 2026 ozzy); found via
 * https://21st.dev/@ddoemonn/components/copy-button
 */
function copyBySelection(text: string): boolean {
	const focused = document.activeElement;
	const area = document.createElement('textarea');
	area.value = text;
	area.readOnly = true;
	area.style.cssText = 'position: fixed; inset: 0 auto auto 0; opacity: 0';
	// Outside an open modal dialog the page is inert and nothing in it can be selected.
	(focused?.closest('dialog, [popover]') ?? document.body).append(area);
	area.select();
	let copied = false;
	try {
		copied = document.execCommand('copy');
	} catch {
		// Not allowed either.
	}
	area.remove();
	if (focused instanceof HTMLElement) {
		focused.focus({ preventScroll: true });
	}
	return copied;
}

/** Puts text on the clipboard; false when the browser allows neither way. */
export async function copyText(text: string): Promise<boolean> {
	try {
		if (navigator.clipboard?.writeText) {
			await navigator.clipboard.writeText(text);
			return true;
		}
	} catch {
		// Refused, for example without focus or permission.
	}
	return copyBySelection(text);
}
