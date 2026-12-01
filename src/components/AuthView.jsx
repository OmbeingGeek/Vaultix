import React, { useState } from 'react';
import { GoogleLogin } from '@react-oauth/google';
import { toast, Bounce } from 'react-toastify';
import PasswordInput from './PasswordInput';

const API = 'http://localhost:3000/api/auth';

const notify = (msg, type = 'dark') =>
    toast(msg, {
        position: 'top-right', autoClose: 4000, hideProgressBar: false,
        closeOnClick: true, pauseOnHover: true, draggable: true,
        theme: type, transition: Bounce,
    });

/**
 * AuthView — full-page sign-in / register screen.
 * Props:
 *   onAuth (user: { id, email, name }) => void  — called after successful auth
 */
export default function AuthView({ onAuth }) {
    const [mode, setMode]         = useState('login');   // 'login' | 'register'
    const [name, setName]         = useState('');
    const [email, setEmail]       = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading]   = useState(false);

    const reset = () => { setName(''); setEmail(''); setPassword(''); };

    async function handleSubmit(e) {
        e.preventDefault();
        if (!email || !password || (mode === 'register' && !name)) {
            notify('⚠️ Please fill in all fields', 'light');
            return;
        }
        setLoading(true);
        try {
            const body = mode === 'register'
                ? { name, email, password }
                : { email, password };

            const res  = await fetch(`${API}/${mode}`, {
                method:      'POST',
                headers:     { 'Content-Type': 'application/json' },
                credentials: 'include',
                body:        JSON.stringify(body),
            });
            const data = await res.json();
            if (!res.ok) { notify(`❌ ${data.error}`, 'light'); return; }
            notify(`✅ Welcome, ${data.user.name}!`);
            reset();
            onAuth(data.user);
        } catch {
            notify('❌ Could not reach the server', 'light');
        } finally {
            setLoading(false);
        }
    }

    async function handleGoogle(credentialResponse) {
        setLoading(true);
        try {
            const res  = await fetch(`${API}/google`, {
                method:      'POST',
                headers:     { 'Content-Type': 'application/json' },
                credentials: 'include',
                body:        JSON.stringify({ credential: credentialResponse.credential }),
            });
            const data = await res.json();
            if (!res.ok) { notify(`❌ ${data.error}`, 'light'); return; }
            notify(`✅ Welcome, ${data.user.name}!`);
            onAuth(data.user);
        } catch {
            notify('❌ Google sign-in failed', 'light');
        } finally {
            setLoading(false);
        }
    }

    const inputCls =
        'rounded-full border border-green-400 w-full px-4 py-2 text-sm text-black focus:outline-none focus:ring-2 focus:ring-green-400';

    return (
        <div className="min-h-screen flex flex-col items-center justify-center bg-green-50 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(120,119,198,0.3),rgba(255,255,255,0))] px-4">
            {/* Branding */}
            <h1 className="text-4xl font-bold mb-1">
                <span className="text-green-500">&lt;</span>
                <span>Vault</span>
                <span className="text-green-500">IX/&gt;</span>
            </h1>
            <p className="text-green-900 text-sm mb-8">Your secure personal password manager</p>

            {/* Card */}
            <div className="w-full max-w-sm bg-white rounded-2xl shadow-lg border border-green-100 p-7">
                {/* Tab switcher */}
                <div className="flex rounded-full border border-green-300 mb-6 overflow-hidden">
                    {['login', 'register'].map(m => (
                        <button
                            key={m}
                            type="button"
                            onClick={() => { setMode(m); reset(); }}
                            className={`cursor-pointer flex-1 py-1.5 text-sm font-semibold transition-colors ${
                                mode === m
                                    ? 'bg-green-500 text-white'
                                    : 'text-green-700 hover:bg-green-50'
                            }`}
                        >
                            {m === 'login' ? 'Sign In' : 'Register'}
                        </button>
                    ))}
                </div>

                <form onSubmit={handleSubmit} className="flex flex-col gap-3">
                    {mode === 'register' && (
                        <input
                            value={name}
                            onChange={e => setName(e.target.value)}
                            placeholder="Full Name"
                            className={inputCls}
                            autoComplete="name"
                        />
                    )}
                    <input
                        type="email"
                        value={email}
                        onChange={e => setEmail(e.target.value)}
                        placeholder="Email"
                        className={inputCls}
                        autoComplete="email"
                    />
                    <PasswordInput
                        value={password}
                        onChange={e => setPassword(e.target.value)}
                        placeholder="Password"
                        className={inputCls}
                        autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                    />
                    <button
                        type="submit"
                        disabled={loading}
                        className="cursor-pointer disabled:cursor-not-allowed mt-1 rounded-full bg-green-500 hover:bg-green-400 text-white font-semibold py-2 text-sm border border-green-700 disabled:opacity-60 transition-colors"
                    >
                        {loading ? '…' : mode === 'login' ? 'Sign In' : 'Create Account'}
                    </button>
                </form>

                {/* Divider */}
                <div className="flex items-center gap-3 my-4">
                    <hr className="flex-1 border-green-200" />
                    <span className="text-xs text-gray-400">or</span>
                    <hr className="flex-1 border-green-200" />
                </div>

                {/* Google Sign-In */}
                <div className="flex justify-center">
                    <GoogleLogin
                        onSuccess={handleGoogle}
                        onError={() => notify('❌ Google sign-in cancelled', 'light')}
                        theme="outline"
                        shape="pill"
                        text={mode === 'register' ? 'signup_with' : 'signin_with'}
                        logo_alignment="left"
                    />
                </div>
            </div>

            <p className="text-xs text-gray-400 mt-6">
                Your data is scoped strictly to your account.
            </p>
        </div>
    );
}
