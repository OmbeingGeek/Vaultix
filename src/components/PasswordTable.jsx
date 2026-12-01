import React from 'react';
import StrengthBadge from './StrengthBadge';

/**
 * PasswordTable — compact scannable vault table.
 *
 * Props:
 *   entries      {Array}    — filtered password entries
 *   onCopy       (text: string) => void
 *   onEdit       (id: string)   => void
 *   onDelete     (id: string)   => void
 *   editingId    {string|null}  — id of the entry currently loaded in the form
 */
export default function PasswordTable({ entries, onCopy, onEdit, onDelete, editingId }) {
    if (!entries || entries.length === 0) return null;

    return (
        <div className="overflow-x-auto rounded-md mb-10 shadow-sm">
            <table className="table-auto w-full rounded-md overflow-hidden text-sm">
                <thead className="bg-green-800 text-white">
                    <tr>
                        <th className="px-3 py-2 text-left font-semibold">Site</th>
                        <th className="px-3 py-2 text-left font-semibold">Username</th>
                        <th className="px-3 py-2 text-left font-semibold">Password</th>
                        <th className="px-3 py-2 text-center font-semibold">Strength</th>
                        <th className="px-3 py-2 text-center font-semibold">Actions</th>
                    </tr>
                </thead>
                <tbody className="bg-green-50 divide-y divide-green-100">
                    {entries.map((item) => {
                        const isEditing = item.id === editingId;
                        return (
                        <tr
                            key={item.id}
                            className={`transition-colors duration-100 ${
                                isEditing
                                    ? 'bg-yellow-50 ring-1 ring-inset ring-yellow-300'
                                    : 'hover:bg-green-100'
                            }`}
                        >
                            {/* Site */}
                            <td className="px-3 py-1.5 max-w-[180px]">
                                <div className="flex items-center gap-1">
                                    <a
                                        href={item.site}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="truncate text-green-700 hover:underline max-w-[130px]"
                                        title={item.site}
                                    >
                                        {item.site}
                                    </a>
                                    <CopyIcon onClick={() => onCopy(item.site)} title="Copy site URL" />
                                </div>
                            </td>

                            {/* Username */}
                            <td className="px-3 py-1.5 max-w-[160px]">
                                <div className="flex items-center gap-1">
                                    <span className="truncate max-w-[110px]" title={item.username}>
                                        {item.username}
                                    </span>
                                    <CopyIcon onClick={() => onCopy(item.username)} title="Copy username" />
                                </div>
                            </td>

                            {/* Password (masked or locked) */}
                            <td className="px-3 py-1.5 max-w-[140px]">
                                <div className="flex items-center gap-1">
                                    {item.locked ? (
                                        <span className="text-xs text-amber-700 font-medium">
                                            {item.decryptError ? '⚠️ Wrong key' : '🔒 Locked'}
                                        </span>
                                    ) : (
                                        <>
                                            <span className="font-mono tracking-widest text-gray-500">
                                                {'•'.repeat(Math.min((item.password || '').length, 12))}
                                            </span>
                                            <CopyIcon onClick={() => onCopy(item.password)} title="Copy password" />
                                        </>
                                    )}
                                </div>
                            </td>

                            {/* Strength */}
                            <td className="px-3 py-1.5 text-center">
                                {!item.locked && (
                                    <StrengthBadge
                                        password={item.password}
                                        site={item.site}
                                        username={item.username}
                                    />
                                )}
                            </td>

                            {/* Actions */}
                            <td className="px-3 py-1.5 text-center whitespace-nowrap">
                                {/* Edit — dimmed while this row is being edited or locked */}
                                <span
                                    className={`mx-1 inline-flex ${isEditing || item.locked ? 'opacity-30 cursor-not-allowed' : 'cursor-pointer'}`}
                                    onClick={() => !isEditing && !item.locked && onEdit(item.id)}
                                    title={item.locked ? 'Unlock vault to edit' : isEditing ? 'Currently editing…' : 'Edit'}
                                >
                                    <lord-icon
                                        src="https://cdn.lordicon.com/gwlusjdu.json"
                                        trigger="hover"
                                        style={{ width: '22px', height: '22px' }}
                                    />
                                </span>
                                {/* Delete */}
                                <span
                                    className="cursor-pointer mx-1 inline-flex"
                                    onClick={() => onDelete(item.id)}
                                    title="Delete"
                                >
                                    <lord-icon
                                        src="https://cdn.lordicon.com/skkahier.json"
                                        trigger="hover"
                                        style={{ width: '22px', height: '22px' }}
                                    />
                                </span>
                            </td>
                        </tr>
                        );
                    })}
                </tbody>
            </table>
        </div>
    );
}

/** Tiny inline copy button using lord-icon */
function CopyIcon({ onClick, title }) {
    return (
        <span
            className="cursor-pointer shrink-0 inline-flex"
            onClick={onClick}
            title={title}
        >
            <lord-icon
                style={{ width: '18px', height: '18px', paddingTop: '1px' }}
                src="https://cdn.lordicon.com/iykgtsbt.json"
                trigger="hover"
            />
        </span>
    );
}
