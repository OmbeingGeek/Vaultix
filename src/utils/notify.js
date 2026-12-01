import { toast, Bounce } from 'react-toastify';

export function notify(msg, { theme = 'dark', autoClose = 4000, hideProgressBar = false } = {}) {
    toast(msg, {
        position: 'top-right',
        autoClose,
        hideProgressBar,
        closeOnClick: true,
        pauseOnHover: true,
        draggable: true,
        theme,
        transition: Bounce,
    });
}
