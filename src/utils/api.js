const rawBaseUrl = import.meta.env.VITE_API_URL || 'https://vaultix-backend-rho.vercel.app';

export const API_BASE_URL = rawBaseUrl.replace(/\/+$/, '');

export function apiUrl(path) {
    const normalizedPath = path.startsWith('/') ? path : `/${path}`;
    return `${API_BASE_URL}${normalizedPath}`;
}
