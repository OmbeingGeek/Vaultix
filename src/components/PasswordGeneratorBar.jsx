import React from 'react';
import { generatePassword } from '../utils/passwordCrypto';
import { toast, Bounce } from 'react-toastify';

/**
 * PasswordGeneratorBar
 *
 * Props:
 *   onGenerate  (password: string) => void  — called with the new password
 *   onClear     ()                 => void  — called when Clear is clicked
 *   hasPassword {boolean}                   — controls Copy disabled state
 *   currentPassword {string}               — the current password value to copy
 *   length      {number}                   — desired generated length (default 10)
 */
export default function PasswordGeneratorBar({
    onGenerate,
    onClear,
    hasPassword,
    currentPassword,
    length = 10,
}) {
    const handleGenerate = () => {
        const pwd = generatePassword(length);
        onGenerate(pwd);
    };

    const handleCopy = () => {
        if (!hasPassword) return;
        navigator.clipboard.writeText(currentPassword);
        toast('🔑 Password copied!', {
            position: 'top-right',
            autoClose: 3000,
            hideProgressBar: false,
            closeOnClick: true,
            pauseOnHover: true,
            draggable: true,
            theme: 'dark',
            transition: Bounce,
        });
    };

    const handleClear = () => {
        onClear();
    };

    const btnBase =
        'px-4 py-1 rounded-full text-sm font-semibold border transition-colors duration-150 cursor-pointer disabled:cursor-not-allowed';

    return (
        <div className="flex gap-2 flex-wrap justify-center mt-1">
            {/* Generate */}
            <button
                type="button"
                onClick={handleGenerate}
                className={`${btnBase} bg-green-500 hover:bg-green-400 border-green-700 text-white`}
                title="Generate a strong password"
            >
                ⚡ Generate
            </button>

            {/* Copy */}
            <button
                type="button"
                onClick={handleCopy}
                disabled={!hasPassword}
                className={`${btnBase} border-green-700 ${
                    hasPassword
                        ? 'bg-white hover:bg-green-50 text-green-800 cursor-pointer'
                        : 'bg-gray-100 text-gray-400 border-gray-300 cursor-not-allowed opacity-60'
                }`}
                title={hasPassword ? 'Copy generated password' : 'Generate or enter a password first'}
            >
                📋 Copy
            </button>

            {/* Clear */}
            <button
                type="button"
                onClick={handleClear}
                className={`${btnBase} bg-white hover:bg-red-50 border-red-300 text-red-600`}
                title="Clear the password field"
            >
                ✕ Clear
            </button>
        </div>
    );
}
