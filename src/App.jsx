import { useState } from 'react';
import { GoogleOAuthProvider } from '@react-oauth/google';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import Navbar   from './components/Navbar';
import Manager  from './components/Manager';
import Footer   from './components/Footer';
import AuthView from './components/AuthView';

const GOOGLE_CLIENT_ID = import.meta.env.VITE_GOOGLE_CLIENT_ID || '';

function App() {
    const [user, setUser] = useState(null);   // null = not authenticated

    const handleAuth    = (u) => setUser(u);
    const handleLogout  = () => setUser(null);

    return (
        <GoogleOAuthProvider clientId={GOOGLE_CLIENT_ID}>
            <ToastContainer />
            <Navbar user={user} onLogout={handleLogout} />

            {user ? (
                <Manager onLogout={handleLogout} />
            ) : (
                <AuthView onAuth={handleAuth} />
            )}

            {user && <Footer />}
        </GoogleOAuthProvider>
    );
}

export default App;
