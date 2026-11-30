import React, { useRef, useState, useEffect, useCallback } from 'react';
import { ToastContainer, toast, Bounce } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { v4 as uuidv4 } from 'uuid';

import PasswordGeneratorBar from './PasswordGeneratorBar';
import StrengthBadge        from './StrengthBadge';
import VaultSearchBar       from './VaultSearchBar';
import PasswordTable        from './PasswordTable';

const API = 'http://localhost:3000/api/passwords';

// ── Toast helper ──────────────────────────────────────────────────────────────
const notify = (msg) =>
    toast(msg, {
        position: 'top-right', autoClose: 5000, hideProgressBar: false,
        closeOnClick: true, pauseOnHover: true, draggable: true,
        theme: 'dark', transition: Bounce,
    });

// ── Authenticated fetch — auto-redirects on 401 ───────────────────────────────
async function apiFetch(url, options = {}, onUnauthorized) {
    const res = await fetch(url, { ...options, credentials: 'include' });
    if (res.status === 401) { onUnauthorized?.(); return null; }
    return res;
}

// ── Manager ───────────────────────────────────────────────────────────────────
const Manager = ({ onLogout }) => {
    // ── Refs ─────────────────────────────────────────────────────────────────
    const eyeRef      = useRef();
    const passwordRef = useRef();

    // ── Form state ────────────────────────────────────────────────────────────
    const [form, setform] = useState({ site: '', username: '', password: '' });

    // ── Vault state ───────────────────────────────────────────────────────────
    const [passwordArray, setPasswordArray] = useState([]);

    // ── Generator state ───────────────────────────────────────────────────────
    const [generatedPwd, setGeneratedPwd] = useState('');

    // ── Search state (never logged / never in URL) ────────────────────────────
    const [searchQuery,    setSearchQuery]    = useState('');
    const [matchPasswords, setMatchPasswords] = useState(false);

    // ── 401 handler: wipe all sensitive state and return to Auth view ─────────
    const handleUnauthorized = useCallback(() => {
        setPasswordArray([]);
        setform({ site: '', username: '', password: '' });
        setGeneratedPwd('');
        setSearchQuery('');
        setMatchPasswords(false);
        onLogout();
    }, [onLogout]);

    // ─────────────────────────────────────────────────────────────────────────
    // Backend helpers
    // ─────────────────────────────────────────────────────────────────────────
    const getPasswords = useCallback(async () => {
        const res = await apiFetch(API, {}, handleUnauthorized);
        if (!res) return;
        const data = await res.json();
        setPasswordArray(data);
    }, [handleUnauthorized]);

    useEffect(() => { getPasswords(); }, [getPasswords]);

    // ─────────────────────────────────────────────────────────────────────────
    // Form handlers
    // ─────────────────────────────────────────────────────────────────────────
    const handleChange = (e) =>
        setform({ ...form, [e.target.name]: e.target.value });

    const showPassword = () => {
        if (eyeRef.current.src.includes('eyecross.png')) {
            eyeRef.current.src       = '/icons/eye.png';
            passwordRef.current.type = 'text';
        } else {
            eyeRef.current.src       = '/icons/eyecross.png';
            passwordRef.current.type = 'password';
        }
    };

    const handleGenerate = (pwd) => {
        setform(f => ({ ...f, password: pwd }));
        setGeneratedPwd(pwd);
        if (passwordRef.current) passwordRef.current.type = 'text';
        if (eyeRef.current)      eyeRef.current.src       = '/icons/eyecross.png';
    };

    const handleClear = () => {
        setform(f => ({ ...f, password: '' }));
        setGeneratedPwd('');
        if (passwordRef.current) passwordRef.current.type = 'password';
        if (eyeRef.current)      eyeRef.current.src       = '/icons/eye.png';
    };

    const resetFormToBlank = () => {
        setform({ site: '', username: '', password: '' });
        setGeneratedPwd('');
        if (passwordRef.current) passwordRef.current.type = 'password';
        if (eyeRef.current)      eyeRef.current.src       = '/icons/eye.png';
    };

    // ─────────────────────────────────────────────────────────────────────────
    // CRUD — all calls use credentials: "include" via apiFetch
    // ─────────────────────────────────────────────────────────────────────────
    const copyText = (text) => {
        navigator.clipboard.writeText(text);
        notify('🚀 Copied to clipboard!');
    };

    const savePassword = async () => {
        if (!form.site || !form.password || !form.username) {
            alert("Don't leave any entry empty!");
            return;
        }

        const id        = form.id || uuidv4();
        const isEditing = Boolean(form.id);
        const payload   = { site: form.site, username: form.username, password: form.password };

        if (isEditing) {
            // UPDATE via PUT /api/passwords/:id
            const res = await apiFetch(`${API}/${id}`, {
                method:  'PUT',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify(payload),
            }, handleUnauthorized);
            if (!res?.ok) { notify('❌ Failed to update'); return; }

            setPasswordArray(prev =>
                prev.map(item => item.id === id ? { ...item, ...payload } : item)
            );
            notify('✏️ Password Updated!');
        } else {
            // INSERT via POST /api/passwords
            const res = await apiFetch(API, {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify({ id, ...payload }),
            }, handleUnauthorized);
            if (!res?.ok) { notify('❌ Failed to save'); return; }

            setPasswordArray(prev => [...prev, { id, ...payload }]);
            notify('🚀 Password Saved!');
        }

        resetFormToBlank();
    };

    const deletePassword = async (id) => {
        if (!confirm('Do you really want to delete this?')) return;
        const res = await apiFetch(`${API}/${id}`, {
            method: 'DELETE',
        }, handleUnauthorized);
        if (!res?.ok) { notify('❌ Failed to delete'); return; }
        setPasswordArray(prev => prev.filter(item => item.id !== id));
        notify('🚀 Successfully Deleted!');
    };

    const editPassword = (id) => {
        const entry = passwordArray.find(i => i.id === id);
        if (!entry) return;
        setform({ ...entry, id });
        setGeneratedPwd('');
        if (passwordRef.current) passwordRef.current.type = 'text';
        if (eyeRef.current)      eyeRef.current.src       = '/icons/eyecross.png';
    };

    const cancelEdit = () => resetFormToBlank();

    // ─────────────────────────────────────────────────────────────────────────
    // Live search filter
    // ─────────────────────────────────────────────────────────────────────────
    const filteredEntries = (() => {
        if (!searchQuery.trim()) return passwordArray;
        const q = searchQuery.toLowerCase();
        return passwordArray.filter(item => {
            const inSite     = item.site?.toLowerCase().includes(q);
            const inUsername = item.username?.toLowerCase().includes(q);
            const inPassword = matchPasswords && item.password?.toLowerCase().includes(q);
            return inSite || inUsername || inPassword;
        });
    })();

    // ─────────────────────────────────────────────────────────────────────────
    // Render
    // ─────────────────────────────────────────────────────────────────────────
    return (
        <>
            <ToastContainer
                position="top-right" autoClose={5000} hideProgressBar={false}
                newestOnTop={false} closeOnClick rtl={false}
                pauseOnFocusLoss draggable pauseOnHover theme="dark" transition={Bounce}
            />

            {/* Background */}
            <div className="absolute top-0 z-[-2] h-screen w-max bg-green-50 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(120,119,198,0.3),rgba(255,255,255,0))]" />

            <div className="p-3 md:mycontainer">
                {/* ── Branding ── */}
                <h1 className="text-4xl font-bold text-center">
                    <span className="text-green-500">&lt;</span>
                    <span>Vault</span>
                    <span className="text-green-500">IX/&gt;</span>
                </h1>
                <p className="text-green-900 text-lg text-center">My own Password Manager</p>

                {/* ── Editing banner ── */}
                {form.id && (
                    <div className="mx-4 mt-3 flex items-center gap-3 rounded-lg border border-yellow-300 bg-yellow-50 px-4 py-2 text-sm text-yellow-800">
                        <span>✏️ Editing entry — original record is safe until you click <strong>Save</strong>.</span>
                        <button
                            type="button"
                            onClick={cancelEdit}
                            className="cursor-pointer ml-auto shrink-0 rounded-full border border-yellow-400 bg-white px-3 py-0.5 text-xs font-semibold text-yellow-700 hover:bg-yellow-100"
                        >
                            ✕ Cancel Edit
                        </button>
                    </div>
                )}

                {/* ── Form ── */}
                <div className="text-black flex flex-col p-4 gap-6 items-center">
                    <input
                        value={form.site} onChange={handleChange}
                        placeholder="Enter Website URL"
                        className="rounded-full border border-green-500 w-full p-4 py-1"
                        type="text" name="site" id="site" autoComplete="off"
                    />

                    {/* Username + Password row */}
                    <div className="flex flex-col md:flex-row w-full items-start gap-4">
                        <input
                            value={form.username} onChange={handleChange}
                            placeholder="Enter Username"
                            className="rounded-full border border-green-500 flex-1 min-w-0 w-full md:w-auto p-4 py-1 h-9"
                            type="text" name="username" id="username" autoComplete="off"
                        />

                        <div className="shrink-0 w-full md:w-64 flex flex-col gap-1">
                            <div className="relative">
                                <input
                                    ref={passwordRef} value={form.password} onChange={handleChange}
                                    placeholder="Enter Password"
                                    className="rounded-full border border-green-500 w-full p-4 py-1 pr-10 h-9"
                                    type="password" name="password" id="password" autoComplete="new-password"
                                />
                                <span className="absolute right-[3px] top-[4px] cursor-pointer" onClick={showPassword}>
                                    <img ref={eyeRef} width={26} src="/icons/eye.png"
                                        alt="toggle password visibility" className="p-1" />
                                </span>
                            </div>
                            {form.password && (
                                <div className="pl-3">
                                    <StrengthBadge
                                        password={form.password} site={form.site}
                                        username={form.username} showHints
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Generator bar */}
                    <PasswordGeneratorBar
                        onGenerate={handleGenerate} onClear={handleClear}
                        hasPassword={!!form.password} currentPassword={form.password} length={16}
                    />

                    {/* Save button */}
                    <button
                        onClick={savePassword}
                        className="cursor-pointer flex justify-center items-center gap-2 bg-green-400 hover:bg-green-300 rounded-full px-8 py-2 w-fit border border-green-900"
                    >
                        <lord-icon src="https://cdn.lordicon.com/jgnvfzqg.json" trigger="hover" />
                        Save
                    </button>
                </div>

                {/* ── Vault Table ── */}
                <div className="passwords">
                    <h2 className="font-bold text-2xl py-4">Your Passwords</h2>

                    {passwordArray.length > 0 && (
                        <VaultSearchBar
                            query={searchQuery} onQueryChange={setSearchQuery}
                            matchPasswords={matchPasswords}
                            onToggleMatch={() => setMatchPasswords(m => !m)}
                        />
                    )}

                    {passwordArray.length === 0 && (
                        <div className="text-gray-500 text-sm">No passwords to show</div>
                    )}
                    {passwordArray.length > 0 && filteredEntries.length === 0 && (
                        <div className="text-gray-500 text-sm">
                            No entries match <strong>"{searchQuery}"</strong>
                        </div>
                    )}

                    <PasswordTable
                        entries={filteredEntries} onCopy={copyText}
                        onEdit={editPassword} onDelete={deletePassword}
                        editingId={form.id || null}
                    />
                </div>
            </div>
        </>
    );
};

export default Manager;
