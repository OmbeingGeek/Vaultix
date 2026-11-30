import React from 'react';

/**
 * VaultSearchBar
 *
 * Renders a search input + "Match passwords" toggle.
 * All state is kept locally inside Manager via props — query and
 * matchPasswords are NEVER logged to console, placed in URL params,
 * or exposed outside this component hierarchy.
 *
 * Props:
 *   query           {string}   — controlled search query
 *   onQueryChange   (q: string) => void
 *   matchPasswords  {boolean}  — whether to also search password field
 *   onToggleMatch   ()         => void
 */
export default function VaultSearchBar({ query, onQueryChange, matchPasswords, onToggleMatch }) {
    return (
        <div className="flex flex-col sm:flex-row items-start sm:items-center gap-2 mb-3">
            {/* Search input */}
            <div className="relative flex-1 w-full">
                <span className="absolute left-3 top-1/2 -translate-y-1/2 text-green-600 pointer-events-none">
                    🔍
                </span>
                <input
                    type="text"
                    value={query}
                    onChange={e => onQueryChange(e.target.value)}
                    placeholder="Search by site or username…"
                    autoComplete="off"
                    spellCheck={false}
                    className="w-full pl-9 pr-4 py-1.5 rounded-full border border-green-400 bg-white text-sm text-black focus:outline-none focus:ring-2 focus:ring-green-400"
                />
                {query && (
                    <button
                        type="button"
                        onClick={() => onQueryChange('')}
                        className="cursor-pointer absolute right-3 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600 text-xs"
                        title="Clear search"
                    >
                        ✕
                    </button>
                )}
            </div>

            {/* Match passwords toggle */}
            <label className="flex items-center gap-2 cursor-pointer select-none text-sm text-gray-700 whitespace-nowrap">
                <span
                    onClick={onToggleMatch}
                    className={`cursor-pointer relative inline-flex items-center w-9 h-5 rounded-full border transition-colors duration-200 ${
                        matchPasswords ? 'bg-green-500 border-green-600' : 'bg-gray-200 border-gray-300'
                    }`}
                >
                    <span
                        className={`absolute left-0.5 w-4 h-4 rounded-full bg-white shadow transition-transform duration-200 ${
                            matchPasswords ? 'translate-x-4' : 'translate-x-0'
                        }`}
                    />
                </span>
                Match passwords
            </label>
        </div>
    );
}
