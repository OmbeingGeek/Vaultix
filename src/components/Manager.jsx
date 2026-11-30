import React, { useRef, useState, useEffect } from 'react';
import { ToastContainer, toast, Bounce } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';
import { v4 as uuidv4 } from 'uuid';

import PasswordGeneratorBar from './PasswordGeneratorBar';
import StrengthBadge        from './StrengthBadge';
import VaultSearchBar       from './VaultSearchBar';
import PasswordTable        from './PasswordTable';

// ─── Toast helper ────────────────────────────────────────────────────────────
const notify = (msg) =>
    toast(msg, {
        position:        'top-right',
        autoClose:       5000,
        hideProgressBar: false,
        closeOnClick:    true,
        pauseOnHover:    true,
        draggable:       true,
        theme:           'dark',
        transition:      Bounce,
    });

// ─── Manager ─────────────────────────────────────────────────────────────────
const Manager = () => {
    // ── Refs ──────────────────────────────────────────────────────────────────
    const eyeRef      = useRef();   // <img> for eye-toggle icon
    const passwordRef = useRef();   // password <input> element

    // ── Form state ────────────────────────────────────────────────────────────
    const [form, setform] = useState({ site: '', username: '', password: '' });

    // ── Vault state ───────────────────────────────────────────────────────────
    const [passwordArray, setPasswordArray] = useState([]);

    // ── Generator state ───────────────────────────────────────────────────────
    // `generatedPwd` tracks whether the current password in `form` was produced
    // by the generator — determines Copy enabled state and Clear behaviour.
    const [generatedPwd, setGeneratedPwd] = useState('');

    // ── Search state (never logged / never in URL) ────────────────────────────
    const [searchQuery,     setSearchQuery]     = useState('');
    const [matchPasswords,  setMatchPasswords]  = useState(false);

    // ─────────────────────────────────────────────────────────────────────────
    // Backend helpers
    // ─────────────────────────────────────────────────────────────────────────
    const getPasswords = async () => {
        try {
            const req  = await fetch('http://localhost:3000/');
            const data = await req.json();
            setPasswordArray(data);
        } catch {
            // Backend not reachable — silently continue with empty vault
        }
    };

    useEffect(() => { getPasswords(); }, []);

    // ─────────────────────────────────────────────────────────────────────────
    // Form handlers
    // ─────────────────────────────────────────────────────────────────────────
    const handleChange = (e) =>
        setform({ ...form, [e.target.name]: e.target.value });

    // Eye toggle (show / hide password input)
    const showPassword = () => {
        if (eyeRef.current.src.includes('eyecross.png')) {
            eyeRef.current.src          = '/icons/eye.png';
            passwordRef.current.type    = 'text';
        } else {
            eyeRef.current.src          = '/icons/eyecross.png';
            passwordRef.current.type    = 'password';
        }
    };

    // ─────────────────────────────────────────────────────────────────────────
    // Generator callbacks (wired from PasswordGeneratorBar)
    // ─────────────────────────────────────────────────────────────────────────
    const handleGenerate = (pwd) => {
        setform(f => ({ ...f, password: pwd }));
        setGeneratedPwd(pwd);
        // Reveal the password so the user can see what was generated
        if (passwordRef.current) passwordRef.current.type = 'text';
        if (eyeRef.current)      eyeRef.current.src       = '/icons/eyecross.png';
    };

    const handleClear = () => {
        setform(f => ({ ...f, password: '' }));
        setGeneratedPwd('');
        // Reset eye icon to hidden state
        if (passwordRef.current) passwordRef.current.type = 'password';
        if (eyeRef.current)      eyeRef.current.src       = '/icons/eye.png';
    };

    // ─────────────────────────────────────────────────────────────────────────
    // CRUD operations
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

        const id = form.id || uuidv4();

        // Delete old version (if editing) then POST the new/updated entry
        await fetch('http://localhost:3000/', {
            method:  'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ id: form.id }),
        });

        setPasswordArray(prev => [
            ...prev.filter(item => item.id !== id),
            { ...form, id },
        ]);

        await fetch('http://localhost:3000/', {
            method:  'POST',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ ...form, id }),
        });

        setform({ site: '', username: '', password: '' });
        setGeneratedPwd('');
        // Reset eye to hidden after save
        if (passwordRef.current) passwordRef.current.type = 'password';
        if (eyeRef.current)      eyeRef.current.src       = '/icons/eye.png';

        notify('🚀 Password Saved!');
    };

    const deletePassword = async (id) => {
        if (!confirm('Do you really want to delete this?')) return;
        setPasswordArray(prev => prev.filter(item => item.id !== id));
        await fetch('http://localhost:3000/', {
            method:  'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body:    JSON.stringify({ id }),
        });
        notify('🚀 Successfully Deleted!');
    };

    const editPassword = (id) => {
        const entry = passwordArray.find(i => i.id === id);
        if (!entry) return;
        setform({ ...entry, id });
        setPasswordArray(prev => prev.filter(item => item.id !== id));
        // Reveal password in input while editing
        if (passwordRef.current) passwordRef.current.type = 'text';
        if (eyeRef.current)      eyeRef.current.src       = '/icons/eyecross.png';
    };

    // ─────────────────────────────────────────────────────────────────────────
    // Live search filter (purely in-memory, never logged)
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
                position="top-right"
                autoClose={5000}
                hideProgressBar={false}
                newestOnTop={false}
                closeOnClick
                rtl={false}
                pauseOnFocusLoss
                draggable
                pauseOnHover
                theme="dark"
                transition={Bounce}
            />

            {/* Background — from bg.ibelick.com */}
            <div className="absolute top-0 z-[-2] h-screen w-max bg-green-50 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(120,119,198,0.3),rgba(255,255,255,0))]" />

            <div className="p-3 md:mycontainer">
                {/* ── Branding ── */}
                <h1 className="text-4xl font-bold text-center">
                    <span className="text-green-500">&lt;</span>
                    <span>Vault</span>
                    <span className="text-green-500">IX/&gt;</span>
                </h1>
                <p className="text-green-900 text-lg text-center">My own Password Manager</p>

                {/* ── Form ── */}
                <div className="text-black flex flex-col p-4 gap-6 items-center">
                    <input
                        value={form.site}
                        onChange={handleChange}
                        placeholder="Enter Website URL"
                        className="rounded-full border border-green-500 w-full p-4 py-1"
                        type="text"
                        name="site"
                        id="site"
                        autoComplete="off"
                    />

                    <div className="flex flex-col md:flex-row w-full justify-between gap-6">
                        <input
                            value={form.username}
                            onChange={handleChange}
                            placeholder="Enter Username"
                            className="rounded-full border border-green-500 w-full p-4 py-1"
                            type="text"
                            name="username"
                            id="username"
                            autoComplete="off"
                        />

                        {/* Password field + eye toggle */}
                        <div className="relative flex-1 flex flex-col gap-1">
                            <div className="relative">
                                <input
                                    ref={passwordRef}
                                    value={form.password}
                                    onChange={handleChange}
                                    placeholder="Enter Password"
                                    className="rounded-full border border-green-500 w-full p-4 py-1 pr-10"
                                    type="password"
                                    name="password"
                                    id="password"
                                    autoComplete="new-password"
                                />
                                <span
                                    className="absolute right-[3px] top-[4px] cursor-pointer"
                                    onClick={showPassword}
                                >
                                    <img
                                        ref={eyeRef}
                                        width={26}
                                        src="/icons/eye.png"
                                        alt="toggle password visibility"
                                        className="p-1"
                                    />
                                </span>
                            </div>

                            {/* Live strength badge (shows while typing) */}
                            {form.password && (
                                <div className="pl-4">
                                    <StrengthBadge
                                        password={form.password}
                                        site={form.site}
                                        username={form.username}
                                        showHints
                                    />
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Generator bar */}
                    <PasswordGeneratorBar
                        onGenerate={handleGenerate}
                        onClear={handleClear}
                        hasPassword={!!form.password}
                        currentPassword={form.password}
                        length={16}
                    />

                    {/* Save button */}
                    <button
                        onClick={savePassword}
                        className="flex justify-center items-center gap-2 bg-green-400 hover:bg-green-300 rounded-full px-8 py-2 w-fit border border-green-900"
                    >
                        <lord-icon
                            src="https://cdn.lordicon.com/jgnvfzqg.json"
                            trigger="hover"
                        />
                        Save
                    </button>
                </div>

                {/* ── Vault Table ── */}
                <div className="passwords">
                    <h2 className="font-bold text-2xl py-4">Your Passwords</h2>

                    {/* Search bar (always visible once vault loaded) */}
                    {passwordArray.length > 0 && (
                        <VaultSearchBar
                            query={searchQuery}
                            onQueryChange={setSearchQuery}
                            matchPasswords={matchPasswords}
                            onToggleMatch={() => setMatchPasswords(m => !m)}
                        />
                    )}

                    {/* Empty states */}
                    {passwordArray.length === 0 && (
                        <div className="text-gray-500 text-sm">No passwords to show</div>
                    )}
                    {passwordArray.length > 0 && filteredEntries.length === 0 && (
                        <div className="text-gray-500 text-sm">
                            No entries match <strong>"{searchQuery}"</strong>
                        </div>
                    )}

                    {/* Table */}
                    <PasswordTable
                        entries={filteredEntries}
                        onCopy={copyText}
                        onEdit={editPassword}
                        onDelete={deletePassword}
                    />
                </div>
            </div>
        </>
    );
};

export default Manager;
