/**
 * Client-Side AES-GCM Vault Encryption Helper (Web Crypto API)
 *
 * - Key derivation: PBKDF2 (SHA-256, 250,000 iterations) with per-user kdfSalt.
 * - Cipher: AES-GCM (256-bit) with a fresh 12-byte random IV per encryption.
 * - Derived CryptoKey is non-extractable and held strictly in memory.
 */

const PBKDF2_ITERATIONS = 250_000;
const IV_LENGTH_BYTES   = 12;
const VAULT_CANARY_TEXT = 'VAULTIX_CANARY_V1';

function toBase64(bytes) {
    let bin = '';
    for (let i = 0; i < bytes.length; i++) {
        bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin);
}

function fromBase64(b64) {
    const bin = atob(b64);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
        bytes[i] = bin.charCodeAt(i);
    }
    return bytes;
}

/**
 * Overwrite a typed array / buffer in-place with zeros before dropping references.
 * @param {Uint8Array | null | undefined} buf
 */
export function wipeBuffer(buf) {
    if (buf && typeof buf.fill === 'function') {
        buf.fill(0);
    }
}

/**
 * Check whether an entry carries an AES-GCM encrypted payload.
 */
export function isEncryptedPayload(enc) {
    return Boolean(
        enc &&
        typeof enc === 'object' &&
        typeof enc.ciphertext === 'string' &&
        typeof enc.iv === 'string' &&
        enc.alg === 'AES-GCM'
    );
}

/**
 * Derive a non-extractable 256-bit AES-GCM CryptoKey from a passphrase and per-user salt.
 *
 * @param {string} passphrase
 * @param {string} kdfSaltBase64
 * @returns {Promise<CryptoKey>}
 */
export async function deriveVaultKey(passphrase, kdfSaltBase64) {
    if (!passphrase || !kdfSaltBase64) {
        throw new Error('Passphrase and salt are required to derive vault key');
    }

    const encoder = new TextEncoder();
    const passBytes = encoder.encode(passphrase);
    const saltBytes = fromBase64(kdfSaltBase64);

    try {
        const baseKey = await window.crypto.subtle.importKey(
            'raw',
            passBytes,
            'PBKDF2',
            false,
            ['deriveKey']
        );

        return await window.crypto.subtle.deriveKey(
            {
                name:       'PBKDF2',
                salt:       saltBytes,
                iterations: PBKDF2_ITERATIONS,
                hash:       'SHA-256',
            },
            baseKey,
            { name: 'AES-GCM', length: 256 },
            false,
            ['encrypt', 'decrypt']
        );
    } finally {
        wipeBuffer(passBytes);
        wipeBuffer(saltBytes);
    }
}

/**
 * Encrypt a plaintext string using AES-GCM with a fresh 12-byte random IV.
 *
 * @param {string} plaintext
 * @param {CryptoKey} cryptoKey
 * @returns {Promise<{ ciphertext: string, iv: string, alg: 'AES-GCM' }>}
 */
export async function encryptVaultValue(plaintext, cryptoKey) {
    const encoder    = new TextEncoder();
    const plainBytes = encoder.encode(plaintext);
    const iv         = window.crypto.getRandomValues(new Uint8Array(IV_LENGTH_BYTES));

    try {
        const cipherBuf = await window.crypto.subtle.encrypt(
            { name: 'AES-GCM', iv },
            cryptoKey,
            plainBytes
        );

        return {
            ciphertext: toBase64(new Uint8Array(cipherBuf)),
            iv:         toBase64(iv),
            alg:        'AES-GCM',
        };
    } finally {
        wipeBuffer(plainBytes);
        wipeBuffer(iv);
    }
}

/**
 * Decrypt an AES-GCM payload `{ ciphertext, iv, alg: 'AES-GCM' }`.
 *
 * @param {{ ciphertext: string, iv: string, alg: string }} payload
 * @param {CryptoKey} cryptoKey
 * @returns {Promise<string>}
 */
export async function decryptVaultValue(payload, cryptoKey) {
    if (!isEncryptedPayload(payload)) {
        throw new Error('Invalid encrypted payload');
    }

    const iv          = fromBase64(payload.iv);
    const cipherBytes = fromBase64(payload.ciphertext);

    try {
        const plainBuf = await window.crypto.subtle.decrypt(
            { name: 'AES-GCM', iv },
            cryptoKey,
            cipherBytes
        );
        const plainBytes = new Uint8Array(plainBuf);
        try {
            return new TextDecoder().decode(plainBytes);
        } finally {
            wipeBuffer(plainBytes);
        }
    } finally {
        wipeBuffer(iv);
        wipeBuffer(cipherBytes);
    }
}

export const encryptVaultPassword = encryptVaultValue;
export const decryptVaultPassword = decryptVaultValue;

/**
 * Create an encrypted canary payload from the known constant `VAULTIX_CANARY_V1`
 * so future unlocks can verify the derived key before accepting a passphrase.
 *
 * @param {CryptoKey} cryptoKey
 * @returns {Promise<{ ciphertext: string, iv: string, alg: 'AES-GCM' }>}
 */
export async function createVaultCanary(cryptoKey) {
    return encryptVaultValue(VAULT_CANARY_TEXT, cryptoKey);
}

/**
 * Verify a derived CryptoKey against a stored `vaultCanary` payload.
 * Returns true only if AES-GCM decryption succeeds and matches `VAULTIX_CANARY_V1`.
 *
 * @param {{ ciphertext: string, iv: string, alg: string }} canaryPayload
 * @param {CryptoKey} cryptoKey
 * @returns {Promise<boolean>}
 */
export async function verifyVaultCanary(canaryPayload, cryptoKey) {
    try {
        const decrypted = await decryptVaultValue(canaryPayload, cryptoKey);
        return decrypted === VAULT_CANARY_TEXT;
    } catch {
        return false;
    }
}
