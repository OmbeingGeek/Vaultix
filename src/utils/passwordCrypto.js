/**
 * Cryptographically secure password generator.
 * Uses window.crypto.getRandomValues() with rejection sampling
 * to eliminate modulo bias, guarantees all character classes,
 * and applies an unbiased Fisher–Yates shuffle.
 */

const LOWERCASE = 'abcdefghijklmnopqrstuvwxyz';
const UPPERCASE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const DIGITS    = '0123456789';
const SYMBOLS   = '!@#$%^&*()_+-=[]{}|;:,.<>?';

const ALL_CHARS = LOWERCASE + UPPERCASE + DIGITS + SYMBOLS;

/**
 * Returns a cryptographically random integer in [0, max) with no modulo bias.
 * Uses rejection sampling: discard values in the biased tail.
 */
function randomIndex(max) {
    const limit = Math.floor(0x100000000 / max) * max; // largest multiple of max ≤ 2^32
    const buf = new Uint32Array(1);
    let val;
    do {
        window.crypto.getRandomValues(buf);
        val = buf[0];
    } while (val >= limit);
    return val % max;
}

/**
 * Unbiased Fisher–Yates in-place shuffle using randomIndex.
 */
function shuffle(arr) {
    for (let i = arr.length - 1; i > 0; i--) {
        const j = randomIndex(i + 1);
        [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
}

/**
 * Generate a strong password of `length` characters (default 10).
 * Guarantees at least one character from each class (lowercase, uppercase,
 * digit, symbol), then fills the rest from ALL_CHARS — all using
 * rejection-sampled crypto random — and shuffles the result.
 */
export function generatePassword(length = 10) {
    if (length < 4) throw new RangeError('Password length must be at least 4');

    const required = [
        LOWERCASE[randomIndex(LOWERCASE.length)],
        UPPERCASE[randomIndex(UPPERCASE.length)],
        DIGITS[randomIndex(DIGITS.length)],
        SYMBOLS[randomIndex(SYMBOLS.length)],
    ];

    const rest = Array.from({ length: length - 4 }, () =>
        ALL_CHARS[randomIndex(ALL_CHARS.length)]
    );

    return shuffle([...required, ...rest]).join('');
}
