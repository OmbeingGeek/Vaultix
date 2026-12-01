import { useState, useEffect } from 'react';
import { ToastContainer, Bounce } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import Navbar   from './components/Navbar';
import Manager  from './components/Manager';
import Footer   from './components/Footer';
import AuthView from './components/AuthView';
import { apiUrl } from './utils/api';

function App() {
    const [user, setUser]               = useState(null);   // null = not authenticated
    const [authLoading, setAuthLoading] = useState(true);   // true until /api/auth/me resolves

    useEffect(() => {
        let active = true;
        (async () => {
            try {
                const res = await fetch(apiUrl('/api/auth/me'), {
                    credentials: 'include',
                });
                if (res.ok) {
                    const data = await res.json();
                    if (active) setUser(data.user ?? null);
                } else if (active) {
                    setUser(null);
                }
            } catch {
                if (active) setUser(null);
            } finally {
                if (active) setAuthLoading(false);
            }
        })();
        return () => { active = false; };
    }, []);

    const handleAuth    = (u) => setUser(u);
    const handleLogout  = () => setUser(null);

    return (
        <>
            <ToastContainer
                position="top-right"
                autoClose={4000}
                hideProgressBar={false}
                newestOnTop={false}
                closeOnClick={true}
                rtl={false}
                pauseOnFocusLoss
                draggable
                pauseOnHover
                theme="dark"
                transition={Bounce}
                style={{ zIndex: 9999 }}
                className="pointer-events-auto"
            />
            <Navbar user={user} onLogout={handleLogout} />

            {authLoading ? (
                <div className="min-h-[calc(100vh-3.5rem)] flex flex-col items-center justify-center bg-green-50 bg-[radial-gradient(ellipse_80%_80%_at_50%_-20%,rgba(120,119,198,0.3),rgba(255,255,255,0))]">
                    <div className="w-8 h-8 rounded-full border-4 border-green-500 border-t-transparent animate-spin mb-3" />
                    <p className="text-green-900 text-sm font-medium">Restoring session...</p>
                </div>
            ) : user ? (
                <Manager user={user} onUserUpdate={setUser} onLogout={handleLogout} />
            ) : (
                <AuthView onAuth={handleAuth} />
            )}

            {!authLoading && user && <Footer />}
        </>
    );
}

export default App;
