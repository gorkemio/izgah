/**
 * Inline validation for forms that rely on native constraints (izgah-ui-v6.md §2: one validation
 * helper). For every `input[data-error]` in the form it:
 *
 * - sets `aria-invalid` once the user has interacted with the field, following `:user-invalid`
 *   (or, where that selector is unsupported, edits plus `validity`, mirrored as the
 *   `.user-invalid-fallback` class so the error styles still apply);
 * - points `aria-describedby` at the field's hint (`data-hint`) and, while invalid, its error
 *   element (`data-error`);
 * - announces the error element's `data-message` 500 ms after blur or change, through `announce`,
 *   alternating a trailing no-break space so a repeated message is read again.
 *
 * Returns the cleanup function, so it fits a `$effect`.
 */
export interface FieldValidityOptions {
	/** Called whenever a field's state is synced, for pages that style around it. */
	onstate?: (control: HTMLInputElement, invalid: boolean) => void;
	/** Receives the text for a polite live region. */
	announce?: (message: string) => void;
}

const ANNOUNCE_DELAY_MS = 500;
const NBSP = '\u00A0';

export function watchFieldValidity(
	form: HTMLFormElement,
	{ onstate, announce }: FieldValidityOptions = {}
): () => void {
	const supportsUserInvalid = typeof CSS !== 'undefined' && CSS.supports('selector(:user-invalid)');
	const dirty = new WeakSet<HTMLInputElement>();
	const timers = new Map<HTMLInputElement, number>();
	const controls = Array.from(form.querySelectorAll<HTMLInputElement>('input[data-error]'));
	let toggle = false;

	const isUserInvalid = (control: HTMLInputElement): boolean => {
		// Read-only fields are barred from constraint validation.
		if (control.readOnly) {
			return false;
		}
		if (supportsUserInvalid) {
			try {
				return control.matches(':user-invalid');
			} catch {
				// Fall through to the manual check.
			}
		}
		return dirty.has(control) && !control.validity.valid;
	};

	const sync = (control: HTMLInputElement): { invalid: boolean; message: string } => {
		const invalid = isUserInvalid(control);
		if (!supportsUserInvalid) {
			control.classList.toggle('user-invalid-fallback', invalid);
		}
		control.setAttribute('aria-invalid', invalid ? 'true' : 'false');

		const hintId = control.dataset.hint;
		const errorId = control.dataset.error;
		const describedBy = [hintId, ...(invalid && errorId ? [errorId] : [])].filter(Boolean);
		if (describedBy.length > 0) {
			control.setAttribute('aria-describedby', describedBy.join(' '));
		} else {
			control.removeAttribute('aria-describedby');
		}

		onstate?.(control, invalid);
		const message =
			invalid && errorId ? (document.getElementById(errorId)?.dataset.message ?? '') : '';
		return { invalid, message };
	};

	const scheduleAnnouncement = (control: HTMLInputElement) => {
		window.clearTimeout(timers.get(control));
		timers.set(
			control,
			window.setTimeout(() => {
				const { invalid, message } = sync(control);
				if (invalid && message && announce) {
					toggle = !toggle;
					announce(toggle ? message : `${message}${NBSP}`);
				}
			}, ANNOUNCE_DELAY_MS)
		);
	};

	const handleInput = (event: Event) => {
		const target = event.currentTarget;
		if (!(target instanceof HTMLInputElement)) {
			return;
		}
		if (target.value.length > 0) {
			dirty.add(target);
		}
		sync(target);
	};

	const handleBlurOrChange = (event: Event) => {
		const target = event.currentTarget;
		if (!(target instanceof HTMLInputElement)) {
			return;
		}
		dirty.add(target);
		sync(target);
		scheduleAnnouncement(target);
	};

	// A submit attempt marks every invalid field, even ones the user never touched.
	const handleInvalid = (event: Event) => {
		const target = event.target;
		if (!(target instanceof HTMLInputElement)) {
			return;
		}
		dirty.add(target);
		sync(target);
	};

	for (const control of controls) {
		control.setAttribute('aria-invalid', 'false');
		control.addEventListener('input', handleInput);
		control.addEventListener('blur', handleBlurOrChange);
		control.addEventListener('change', handleBlurOrChange);
	}
	form.addEventListener('invalid', handleInvalid, true);

	return () => {
		for (const control of controls) {
			window.clearTimeout(timers.get(control));
			control.removeEventListener('input', handleInput);
			control.removeEventListener('blur', handleBlurOrChange);
			control.removeEventListener('change', handleBlurOrChange);
		}
		form.removeEventListener('invalid', handleInvalid, true);
	};
}
