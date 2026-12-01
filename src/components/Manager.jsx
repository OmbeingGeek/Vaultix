import React, { useRef, useState, useEffect, useCallback } from 'react';
import { toast, Bounce } from 'react-toastify';
import { v4 as uuidv4 } from 'uuid';

import PasswordGeneratorBar from './PasswordGeneratorBar';
import PasswordInput        from './PasswordInput';
import StrengthBadge        from './StrengthBadge';
import VaultSearchBar       from './VaultSearchBar';
import PasswordTable        from './PasswordTable';
import {
    deriveVaultKey,
    encryptVaultPassword,
    decryptVaultPassword,
    createVaultCanary,
    verifyVaultCanary,
    isEncryptedPayload,
    wipeBuffer,
} from '../utils/vaultCrypto';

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

/**
 * Overwrite sensitive string/buffer references in an entry object before
 * dropping it from memory (e.g., on Delete, Clear, or Logout).
 */
function zeroOutEntry(entry) {
    if (!entry) return;
    if (typeof entry.password === 'string' && entry.password.length > 0) {
        const scratch = new TextEncoder().encode(entry.password);
        wipeBuffer(scratch);
    }
    entry.password = '';
    if (entry.encrypted) {
        entry.encrypted.ciphertext = '';
        entry.encrypted.iv         = '';
    }
}

// ── Manager ───────────────────────────────────────────────────────────────────
const Manager = ({ user, onUserUpdate, onLogout }) => {
    // ── Refs ─────────────────────────────────────────────────────────────────
    const passwordRef     = useRef();
    const unlockInputRef  = useRef();
    const secretsRef      = useRef({ rawEntries: [], passwordArray: [], form: null });

    // ── Form state ────────────────────────────────────────────────────────────
    const [form, setform] = useState({ site: '', username: '', password: '' });

    // ── Raw & decrypted vault state ───────────────────────────────────────────
    const [rawEntries,    setRawEntries]    = useState([]);
    const [passwordArray, setPasswordArray] = useState([]);

    // ── In-memory AES-GCM CryptoKey (never persisted to storage) ──────────────
    const [vaultKey,            setVaultKey]            = useState(null);
    const [unlockInput,         setUnlockInput]         = useState('');
    const [confirmUnlockInput,  setConfirmUnlockInput]  = useState('');
    const [unlocking,           setUnlocking]           = useState(false);
    const [unlockPrompted,      setUnlockPrompted]      = useState(false);

    const isFirstTimeSetup = !user?.vaultCanary;

    // ── Generator state ───────────────────────────────────────────────────────
    const [generatedPwd, setGeneratedPwd] = useState('');

    // ── Search state (never logged / never in URL) ────────────────────────────
    const [searchQuery,    setSearchQuery]    = useState('');
    const [matchPasswords, setMatchPasswords] = useState(false);

    // ── Wipe all sensitive in-memory state ────────────────────────────────────
    const wipeSensitiveState = useCallback(() => {
        setRawEntries(prev => { prev.forEach(zeroOutEntry); return []; });
        setPasswordArray(prev => { prev.forEach(zeroOutEntry); return []; });
        setform({ site: '', username: '', password: '' });
        setGeneratedPwd('');
        setSearchQuery('');
        setMatchPasswords(false);
        setVaultKey(null);
        setUnlockInput('');
        setConfirmUnlockInput('');
        if (passwordRef.current) {
            passwordRef.current.value = '';
        }
    }, []);

    // ── 401 handler: wipe all sensitive state and return to Auth view ─────────
    const handleUnauthorized = useCallback(() => {
        wipeSensitiveState();
        onLogout();
    }, [wipeSensitiveState, onLogout]);

    // Keep latest refs so unmount (e.g., Logout from Navbar) always wipes memory
    useEffect(() => {
        secretsRef.current = { rawEntries, passwordArray, form };
    }, [rawEntries, passwordArray, form]);

    useEffect(() => {
        return () => {
            const { rawEntries: raw, passwordArray: dec, form: f } = secretsRef.current;
            raw.forEach(zeroOutEntry);
            dec.forEach(zeroOutEntry);
            zeroOutEntry(f);
        };
    }, []);

    // ── Decrypt raw entries whenever rawEntries or vaultKey changes ───────────
    useEffect(() => {
        let cancelled = false;
        (async () => {
            let hadDecryptError = false;
            const resolved = await Promise.all(
                rawEntries.map(async (item) => {
                    if (isEncryptedPayload(item.encrypted)) {
                        if (!vaultKey) {
                            return { ...item, password: '', locked: true, decryptError: false };
                        }
                        try {
                            const plain = await decryptVaultPassword(item.encrypted, vaultKey);
                            return { ...item, password: plain, locked: false, decryptError: false };
                        } catch {
                            hadDecryptError = true;
                            return { ...item, password: '', locked: true, decryptError: true };
                        }
                    }
                    // Legacy plain-text entry during transition
                    return { ...item, password: item.password || '', locked: false, decryptError: false };
                })
            );
            if (!cancelled) {
                setPasswordArray(resolved);
                if (hadDecryptError) {
                    notify('⚠️ Some entries could not be decrypted — verify your vault passphrase.');
                }
            }
        })();
        return () => { cancelled = true; };
    }, [rawEntries, vaultKey]);

    // ─────────────────────────────────────────────────────────────────────────
    // Backend helpers
    // ─────────────────────────────────────────────────────────────────────────
    const getPasswords = useCallback(async () => {
        const res = await apiFetch(API, {}, handleUnauthorized);
        if (!res) return;
        const data = await res.json();
        setRawEntries(data);
    }, [handleUnauthorized]);

    useEffect(() => { getPasswords(); }, [getPasswords]);

    // ─────────────────────────────────────────────────────────────────────────
    // Vault unlock / lock handlers
    // ─────────────────────────────────────────────────────────────────────────
    const handleUnlockVault = async (e) => {
        e.preventDefault();
        if (!unlockInput) return;
        if (isFirstTimeSetup && unlockInput !== confirmUnlockInput) {
            notify('❌ Passphrases do not match');
            return;
        }
        if (!user?.kdfSalt) {
            notify('❌ Missing encryption salt — please sign out and sign in again.');
            return;
        }
        setUnlocking(true);
        const passBuf        = new TextEncoder().encode(unlockInput);
        const confirmPassBuf = confirmUnlockInput ? new TextEncoder().encode(confirmUnlockInput) : null;
        try {
            const key = await deriveVaultKey(unlockInput, user.kdfSalt);

            if (user.vaultCanary) {
                const valid = await verifyVaultCanary(user.vaultCanary, key);
                if (!valid) {
                    notify('❌ Incorrect vault passphrase');
                    return;
                }
            } else {
                const canary = await createVaultCanary(key);
                const res = await apiFetch('http://localhost:3000/api/auth/vault-canary', {
                    method:  'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body:    JSON.stringify({ vaultCanary: canary }),
                }, handleUnauthorized);
                if (!res) return;
                if (!res.ok) {
                    notify('❌ Failed to initialize vault verifier');
                    return;
                }
                onUserUpdate?.(prev => prev ? { ...prev, vaultCanary: canary } : prev);
            }

            setVaultKey(key);
            setUnlockPrompted(false);
            notify('🔓 Vault unlocked in memory');
        } catch {
            notify('❌ Failed to derive vault key');
        } finally {
            wipeBuffer(passBuf);
            wipeBuffer(confirmPassBuf);
            setUnlockInput('');
            setConfirmUnlockInput('');
            setUnlocking(false);
        }
    };

    const handleLockVault = () => {
        setVaultKey(null);
        setUnlockInput('');
        setConfirmUnlockInput('');
        setform(f => ({ ...f, password: '' }));
        setGeneratedPwd('');
        notify('🔒 Vault locked');
    };

    // ─────────────────────────────────────────────────────────────────────────
    // Form handlers
    // ─────────────────────────────────────────────────────────────────────────
    const handleChange = (e) =>
        setform({ ...form, [e.target.name]: e.target.value });

    const handleGenerate = (pwd) => {
        setform(f => ({ ...f, password: pwd }));
        setGeneratedPwd(pwd);
    };

    const handleClear = () => {
        if (form.password) {
            const scratch = new TextEncoder().encode(form.password);
            wipeBuffer(scratch);
        }
        setform(f => ({ ...f, password: '' }));
        setGeneratedPwd('');
        if (passwordRef.current) {
            passwordRef.current.value = '';
        }
    };

    const resetFormToBlank = () => {
        if (form.password) {
            const scratch = new TextEncoder().encode(form.password);
            wipeBuffer(scratch);
        }
        setform({ site: '', username: '', password: '' });
        setGeneratedPwd('');
        if (passwordRef.current) {
            passwordRef.current.value = '';
        }
    };

    // ─────────────────────────────────────────────────────────────────────────
    // CRUD — encrypts with AES-GCM when vaultKey is unlocked
    // ─────────────────────────────────────────────────────────────────────────
    const copyText = (text) => {
        if (!text) return;
        navigator.clipboard.writeText(text);
        notify('🚀 Copied to clipboard!');
    };

    const savePassword = async () => {
        if (!form.site || !form.password || !form.username) {
            alert("Don't leave any entry empty!");
            return;
        }
        if (!vaultKey) {
            setUnlockPrompted(true);
            unlockInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            unlockInputRef.current?.focus();
            notify('🔒 Unlock your vault first to encrypt & save passwords');
            return;
        }

        const id        = form.id || uuidv4();
        const isEditing = Boolean(form.id);
        const encrypted = await encryptVaultPassword(form.password, vaultKey);
        const payload   = { site: form.site, username: form.username, encrypted };

        if (isEditing) {
            const res = await apiFetch(`${API}/${id}`, {
                method:  'PUT',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify(payload),
            }, handleUnauthorized);
            if (!res?.ok) { notify('❌ Failed to update'); return; }

            setRawEntries(prev =>
                prev.map(item => item.id === id ? { ...item, ...payload, password: '' } : item)
            );
            notify('✏️ Password Updated!');
        } else {
            const res = await apiFetch(API, {
                method:  'POST',
                headers: { 'Content-Type': 'application/json' },
                body:    JSON.stringify({ id, ...payload }),
            }, handleUnauthorized);
            if (!res?.ok) { notify('❌ Failed to save'); return; }

            setRawEntries(prev => [...prev, { id, ...payload }]);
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

        // Overwrite in-memory secret fields before dropping references
        const targetRaw = rawEntries.find(item => item.id === id);
        const targetDec = passwordArray.find(item => item.id === id);
        zeroOutEntry(targetRaw);
        zeroOutEntry(targetDec);

        setRawEntries(prev => prev.filter(item => item.id !== id));
        notify('🚀 Successfully Deleted!');
    };

    const editPassword = (id) => {
        const entry = passwordArray.find(i => i.id === id);
        if (!entry || entry.locked) return;
        setform({ site: entry.site, username: entry.username, password: entry.password, id });
        setGeneratedPwd('');
    };

    const cancelEdit = () => resetFormToBlank();

    // ─────────────────────────────────────────────────────────────────────────
    // Live search filter (skips locked passwords safely)
    // ─────────────────────────────────────────────────────────────────────────
    const filteredEntries = (() => {
        if (!searchQuery.trim()) return passwordArray;
        const q = searchQuery.toLowerCase();
        return passwordArray.filter(item => {
            const inSite     = item.site?.toLowerCase().includes(q);
            const inUsername = item.username?.toLowerCase().includes(q);
            const inPassword = matchPasswords && !item.locked && item.password?.toLowerCase().includes(q);
            return inSite || inUsername || inPassword;
        });
    })();

    // ─────────────────────────────────────────────────────────────────────────
    // Render
    // ─────────────────────────────────────────────────────────────────────────
    return (
        <>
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

                {/* ── Vault Unlock / Lock Bar ── */}
                {!vaultKey ? (
                    <form
                        onSubmit={handleUnlockVault}
                        className={`mx-4 mt-4 flex flex-col gap-2 rounded-xl border px-4 py-3 text-sm transition-colors ${
                            unlockPrompted
                                ? 'border-amber-400 bg-amber-50 ring-2 ring-amber-300'
                                : 'border-green-300 bg-green-50'
                        }`}
                    >
                        <div className="flex flex-col sm:flex-row items-center gap-2 w-full">
                            <span className="text-green-900 font-medium whitespace-nowrap">
                                {isFirstTimeSetup
                                    ? '🔑 Set Master Passphrase (AES-GCM):'
                                    : '🔒 Unlock Vault (AES-GCM):'}
                            </span>
                            <PasswordInput
                                ref={unlockInputRef}
                                value={unlockInput}
                                onChange={e => setUnlockInput(e.target.value)}
                                placeholder={
                                    isFirstTimeSetup
                                        ? 'Enter master passphrase (kept in memory only)'
                                        : 'Enter vault passphrase (kept in memory only)'
                                }
                                autoComplete="off"
                                wrapperClassName="flex-1 min-w-0 w-full"
                                className="w-full rounded-full border border-green-400 bg-white px-4 py-1 text-sm text-black focus:outline-none focus:ring-2 focus:ring-green-400"
                            />
                            {isFirstTimeSetup && (
                                <PasswordInput
                                    value={confirmUnlockInput}
                                    onChange={e => setConfirmUnlockInput(e.target.value)}
                                    placeholder="Confirm master passphrase"
                                    autoComplete="off"
                                    wrapperClassName="flex-1 min-w-0 w-full"
                                    className="w-full rounded-full border border-green-400 bg-white px-4 py-1 text-sm text-black focus:outline-none focus:ring-2 focus:ring-green-400"
                                />
                            )}
                            <button
                                type="submit"
                                disabled={
                                    unlocking ||
                                    !unlockInput ||
                                    (isFirstTimeSetup && !confirmUnlockInput)
                                }
                                className="cursor-pointer disabled:cursor-not-allowed shrink-0 rounded-full bg-green-500 hover:bg-green-400 disabled:opacity-60 px-4 py-1 text-xs font-semibold text-white border border-green-700"
                            >
                                {isFirstTimeSetup
                                    ? (unlocking ? 'Setting up…' : 'Set & Unlock')
                                    : (unlocking ? 'Deriving…' : 'Unlock')}
                            </button>
                        </div>
                        {isFirstTimeSetup && (
                            <p className="text-xs text-green-800 pl-1">
                                First-time setup: this passphrase locks your entire vault—make sure you remember it.
                            </p>
                        )}
                    </form>
                ) : (
                    <div className="mx-4 mt-4 flex items-center justify-between rounded-xl border border-green-200 bg-green-50 px-4 py-2 text-xs text-green-800">
                        <span>🔓 Vault unlocked (AES-256-GCM in-memory key)</span>
                        <button
                            type="button"
                            onClick={handleLockVault}
                            className="cursor-pointer rounded-full border border-green-400 bg-white px-3 py-0.5 font-semibold text-green-700 hover:bg-green-100"
                        >
                            Lock Vault
                        </button>
                    </div>
                )}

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
                            <PasswordInput
                                ref={passwordRef}
                                value={form.password}
                                onChange={handleChange}
                                placeholder="Enter Password"
                                className="rounded-full border border-green-500 w-full p-4 py-1 h-9"
                                name="password"
                                id="password"
                                autoComplete="new-password"
                            />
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
