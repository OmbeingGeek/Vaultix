/**
 * Context-aware password strength evaluator.
 * Returns { level: 'Weak'|'Fair'|'Strong', score: number, hints: string[] }
 */

// --- Leetspeak normalization map ---
const LEET_MAP = { '@': 'a', '0': 'o', '1': 'i', '3': 'e', '$': 's', '5': 's', '7': 't', '4': 'a' };

function normalizeLeet(str) {
    return str
        .toLowerCase()
        .split('')
        .map(c => LEET_MAP[c] ?? c)
        .join('');
}

// --- Known keyboard row sequences (and their reverses) ---
const KEYBOARD_SEQS = [
    'qwertyuiop', 'asdfghjkl', 'zxcvbnm',
    'qwerty', 'asdfgh', 'zxcvbn',
    '1234567890', '0987654321',
];

/** Extract meaningful context tokens from site URL and username */
function extractContextTokens(site = '', username = '') {
    const tokens = new Set();

    // Site: strip protocol, www., and TLD → take domain label
    const siteClean = site
        .replace(/^https?:\/\//i, '')
        .replace(/^www\./i, '')
        .split(/[./]/)[0]  // first segment = brand name
        .toLowerCase();
    if (siteClean.length >= 3) tokens.add(siteClean);

    // Username: full handle, part before '@', and substrings >= 3 chars
    const uLower = username.toLowerCase().split('@')[0];
    if (uLower.length >= 3) {
        tokens.add(uLower);
        // sliding substrings of length 3..6
        for (let len = 3; len <= Math.min(uLower.length, 6); len++) {
            for (let i = 0; i <= uLower.length - len; i++) {
                tokens.add(uLower.slice(i, i + len));
            }
        }
    }

    return [...tokens].filter(t => t.length >= 3);
}

/**
 * Evaluate password strength in context of site and username.
 *
 * @param {string} password
 * @param {{ site?: string, username?: string }} context
 * @returns {{ level: 'Weak'|'Fair'|'Strong', score: number, hints: string[] }}
 */
export function evaluatePasswordStrength(password, { site = '', username = '' } = {}) {
    const hints = [];
    let score = 0;

    if (!password) return { level: 'Weak', score: 0, hints: ['Enter a password'] };

    const len = password.length;
    const lower = password.toLowerCase();
    const normed = normalizeLeet(password);

    // ── 1. Length ────────────────────────────────────────────────────────────
    if (len >= 16) score += 3;
    else if (len >= 12) score += 2;
    else if (len >= 8)  score += 1;
    else hints.push('Use at least 8 characters');

    // ── 2. Character-class diversity ─────────────────────────────────────────
    const hasLower   = /[a-z]/.test(password);
    const hasUpper   = /[A-Z]/.test(password);
    const hasDigit   = /[0-9]/.test(password);
    const hasSymbol  = /[^a-zA-Z0-9]/.test(password);
    const classCount = [hasLower, hasUpper, hasDigit, hasSymbol].filter(Boolean).length;

    score += classCount - 1; // 0–3 extra points
    if (!hasUpper)  hints.push('Add uppercase letters');
    if (!hasDigit)  hints.push('Add numbers');
    if (!hasSymbol) hints.push('Add symbols (!@#…)');

    // ── 3. Repeated characters (aaa, 111) ────────────────────────────────────
    if (/(.)\1{2,}/.test(password)) {
        score -= 2;
        hints.push('Avoid repeated characters (aaa, 111)');
    }

    // ── 4. Sequential runs (abc, 123, xyz) ───────────────────────────────────
    let hasSeqRun = false;
    for (let i = 0; i < len - 2; i++) {
        const a = password.charCodeAt(i);
        const b = password.charCodeAt(i + 1);
        const c = password.charCodeAt(i + 2);
        if (b - a === 1 && c - b === 1) { hasSeqRun = true; break; }
        if (a - b === 1 && b - c === 1) { hasSeqRun = true; break; }
    }
    if (hasSeqRun) {
        score -= 1;
        hints.push('Avoid sequential runs (abc, 123)');
    }

    // ── 5. Keyboard-pattern sequences ────────────────────────────────────────
    const hasKbSeq = KEYBOARD_SEQS.some(seq => lower.includes(seq.slice(0, 4)));
    if (hasKbSeq) {
        score -= 2;
        hints.push('Avoid keyboard patterns (qwerty, asdf)');
    }

    // ── 6. Context similarity ─────────────────────────────────────────────────
    const tokens = extractContextTokens(site, username);
    const normedPw = normalizeLeet(lower);
    const contextMatch = tokens.find(tok => normedPw.includes(normalizeLeet(tok)));
    if (contextMatch) {
        score -= 3;
        hints.push(`Password is too similar to your ${site ? 'site/username' : 'username'}`);
    }

    // ── 7. Classify ──────────────────────────────────────────────────────────
    const clampedScore = Math.max(0, score);
    let level;
    if (clampedScore >= 5)      level = 'Strong';
    else if (clampedScore >= 3) level = 'Fair';
    else                        level = 'Weak';

    return { level, score: clampedScore, hints: hints.slice(0, 2) }; // cap hints for compact display
}
