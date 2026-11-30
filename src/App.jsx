import { useState } from 'react';
import { ToastContainer } from 'react-toastify';
import 'react-toastify/dist/ReactToastify.css';

import Navbar   from './components/Navbar';
import Manager  from './components/Manager';
import Footer   from './components/Footer';
import AuthView from './components/AuthView';

function App() {
    const [user, setUser] = useState(null);   // null = not authenticated

    const handleAuth    = (u) => setUser(u);
    const handleLogout  = () => setUser(null);

    return (
        <>
            <ToastContainer />
            <Navbar user={user} onLogout={handleLogout} />

            {user ? (
                <Manager onLogout={handleLogout} />
            ) : (
                <AuthView onAuth={handleAuth} />
            )}

            {user && <Footer />}
        </>
    );
}

export default App;
