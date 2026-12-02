const DEFAULT_CLEAR_DELAY_MS = 20000;

let clearTimerId = null;

/**
 * Cancel any pending automatic clipboard-clear timeout.
 */
export function clearClipboardTimer() {
    if (clearTimerId !== null) {
        clearTimeout(clearTimerId);
        clearTimerId = null;
    }
}

/**
 * Copy text to the clipboard and schedule an automatic clear after delayMs.
 * Checks navigator.clipboard.readText() before clearing so newer clipboard
 * contents are preserved, falling back to clearing on permission/read error.
 */
export function copyWithAutoClear(text, delayMs = DEFAULT_CLEAR_DELAY_MS) {
    if (!text) return;
    clearClipboardTimer();
    Promise.resolve(navigator.clipboard.writeText(text)).catch(() => {});

    clearTimerId = setTimeout(async () => {
        clearTimerId = null;
        let shouldClear = true;
        try {
            if (typeof navigator.clipboard.readText === 'function') {
                const current = await navigator.clipboard.readText();
                shouldClear = current === text;
            }
        } catch {
            shouldClear = true;
        }
        if (shouldClear) {
            try {
                await navigator.clipboard.writeText('');
            } catch {
                // Ignore write errors when tab lacks focus or clipboard permission
            }
        }
    }, delayMs);
}
