import React from 'react';
import { googleLogout } from '@react-oauth/google';
import { toast, Bounce } from 'react-toastify';

const notify = (msg) =>
    toast(msg, {
        position: 'top-right', autoClose: 3000, hideProgressBar: true,
        closeOnClick: true, theme: 'dark', transition: Bounce,
    });

/**
 * Navbar
 * Props:
 *   user       {{ id, email, name } | null}
 *   onLogout   () => void
 */
const Navbar = ({ user, onLogout }) => {

    const handleLogout = async () => {
        try {
            // 1. Clear the HttpOnly cookie server-side
            await fetch('http://localhost:3000/api/auth/logout', {
                method:      'POST',
                credentials: 'include',
            });
        } catch { /* network error — still clear client state */ }

        // 2. Revoke Google auto-select so it won't silently re-authenticate
        googleLogout();

        // 3. Tell App to wipe all in-memory state and show AuthView
        notify('👋 Signed out successfully');
        onLogout();
    };

    return (
        <nav className="bg-slate-800 text-white">
            <div className="mycontainer flex justify-between items-center px-4 py-5 h-14">

                {/* Logo */}
                <div className="logo font-bold text-white text-2xl">
                    <span className="text-green-500">&lt;</span>
                    <span>Vault</span>
                    <span className="text-green-500">IX/&gt;</span>
                </div>

                {/* Right side */}
                <div className="flex items-center gap-3">
                    {user ? (
                        <>
                            {/* Signed-in user pill */}
                            <span className="hidden sm:inline text-xs text-green-300 font-medium truncate max-w-[180px]">
                                {user.name || user.email}
                            </span>

                            {/* Logout button */}
                            <button
                                onClick={handleLogout}
                                className="cursor-pointer text-white bg-red-600 hover:bg-red-500 rounded-full flex items-center gap-1.5 px-3 py-1 text-sm font-semibold ring-white ring-1 transition-colors"
                                title="Sign out"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" className="w-4 h-4" fill="none"
                                    viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2}>
                                    <path strokeLinecap="round" strokeLinejoin="round"
                                        d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a2 2 0 01-2 2H5a2 2 0 01-2-2V7a2 2 0 012-2h6a2 2 0 012 2v1" />
                                </svg>
                                Logout
                            </button>
                        </>
                    ) : (
                        /* GitHub link (shown when signed out / on auth screen) */
                        <a
                            href="https://github.com/OmbeingGeek/"
                            target="_blank"
                            rel="noopener noreferrer"
                            className="cursor-pointer text-white bg-green-700 hover:bg-green-600 my-5 mx-2 rounded-full flex justify-center items-center ring-white ring-1 transition-colors"
                        >
                            <img className="invert w-10 p-1" src="/icons/github.png" alt="GitHub logo" />
                            <span className="font-bold px-2">GitHub</span>
                        </a>
                    )}
                </div>
            </div>
        </nav>
    );
};

export default Navbar;
