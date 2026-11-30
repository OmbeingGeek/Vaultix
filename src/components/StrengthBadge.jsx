import React from 'react';
import { evaluatePasswordStrength } from '../utils/passwordStrength';

/**
 * StrengthBadge — compact inline badge showing Weak / Fair / Strong.
 * Also shows up to 2 short hints below when `showHints` is true.
 *
 * Props:
 *   password  {string}  — the password to evaluate
 *   site      {string}  — context: site URL
 *   username  {string}  — context: username
 *   showHints {boolean} — whether to render hint text (default false)
 */
const STYLES = {
    Strong: 'bg-green-100 text-green-800 border-green-400',
    Fair:   'bg-yellow-100 text-yellow-800 border-yellow-400',
    Weak:   'bg-red-100 text-red-700 border-red-400',
};

const DOT_STYLES = {
    Strong: 'bg-green-500',
    Fair:   'bg-yellow-400',
    Weak:   'bg-red-500',
};

export default function StrengthBadge({ password, site = '', username = '', showHints = false }) {
    if (!password) return null;

    const { level, hints } = evaluatePasswordStrength(password, { site, username });
    const badgeCls = `inline-flex items-center gap-1 px-2 py-0.5 rounded-full border text-xs font-semibold ${STYLES[level]}`;
    const dotCls   = `w-1.5 h-1.5 rounded-full ${DOT_STYLES[level]}`;

    return (
        <span className="inline-flex flex-col gap-0.5 align-middle">
            <span className={badgeCls}>
                <span className={dotCls} />
                {level}
            </span>
            {showHints && hints.length > 0 && (
                <span className="text-xs text-gray-500 pl-1">
                    {hints[0]}
                </span>
            )}
        </span>
    );
}
