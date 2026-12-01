const crypto   = require('crypto');
const express  = require('express');
const bcrypt   = require('bcryptjs');
const jwt      = require('jsonwebtoken');
const { OAuth2Client } = require('google-auth-library');

const router = express.Router();

function generateKdfSalt() {
    return crypto.randomBytes(16).toString('base64');
}

async function ensureKdfSalt(users, user) {
    if (user.kdfSalt) return user.kdfSalt;
    const kdfSalt = generateKdfSalt();
    await users.updateOne({ _id: user._id }, { $set: { kdfSalt } });
    return kdfSalt;
}

// ── Helpers ──────────────────────────────────────────────────────────────────

const COOKIE_OPTS = {
    httpOnly:  true,
    sameSite:  'lax',           // 'none' + secure:true if you serve over HTTPS
    secure:    process.env.NODE_ENV === 'production',
    maxAge:    7 * 24 * 60 * 60 * 1000,  // 7 days
    path:      '/',
};

function issueToken(res, userId) {
    const token = jwt.sign({ userId: userId.toString() }, process.env.JWT_SECRET, {
        expiresIn: '7d',
    });
    res.cookie('authToken', token, COOKIE_OPTS);
    return token;
}

function formatUser(user, kdfSalt) {
    return {
        id:          user._id,
        email:       user.email,
        name:        user.name,
        kdfSalt,
        vaultCanary: user.vaultCanary ?? null,
    };
}

function isValidVaultCanary(canary) {
    return Boolean(
        canary &&
        typeof canary === 'object' &&
        typeof canary.ciphertext === 'string' && canary.ciphertext.length > 0 &&
        typeof canary.iv === 'string' && canary.iv.length > 0 &&
        canary.alg === 'AES-GCM'
    );
}

function getCollection(req) {
    return req.app.locals.db.collection('users');
}

// ── POST /api/auth/register ───────────────────────────────────────────────────
router.post('/register', async (req, res) => {
    const { email, password, name } = req.body;
    if (!email || !password || !name) {
        return res.status(400).json({ error: 'name, email and password are required' });
    }
    if (password.length < 8) {
        return res.status(400).json({ error: 'Password must be at least 8 characters' });
    }

    const users = getCollection(req);
    const existing = await users.findOne({ email: email.toLowerCase() });
    if (existing) {
        return res.status(409).json({ error: 'Email already registered' });
    }

    const hash    = await bcrypt.hash(password, 12);
    const kdfSalt = generateKdfSalt();
    const { insertedId } = await users.insertOne({
        email:        email.toLowerCase(),
        name,
        passwordHash: hash,
        kdfSalt,
        vaultCanary:  null,
        provider:     'local',
        createdAt:    new Date(),
    });

    issueToken(res, insertedId);
    res.status(201).json({
        user: formatUser({ _id: insertedId, email: email.toLowerCase(), name, vaultCanary: null }, kdfSalt),
    });
});

// ── POST /api/auth/login ──────────────────────────────────────────────────────
router.post('/login', async (req, res) => {
    const { email, password } = req.body;
    if (!email || !password) {
        return res.status(400).json({ error: 'email and password are required' });
    }

    const users = getCollection(req);
    const user  = await users.findOne({ email: email.toLowerCase() });
    if (!user || !user.passwordHash) {
        return res.status(401).json({ error: 'Invalid credentials' });
    }

    const ok = await bcrypt.compare(password, user.passwordHash);
    if (!ok) {
        return res.status(401).json({ error: 'Invalid credentials' });
    }

    const kdfSalt = await ensureKdfSalt(users, user);
    issueToken(res, user._id);
    res.json({ user: formatUser(user, kdfSalt) });
});

// ── POST /api/auth/google ─────────────────────────────────────────────────────
router.post('/google', async (req, res) => {
    const { credential } = req.body;   // Google ID token from frontend
    if (!credential) {
        return res.status(400).json({ error: 'Missing Google credential' });
    }

    const client = new OAuth2Client(process.env.GOOGLE_CLIENT_ID);
    let payload;
    try {
        const ticket = await client.verifyIdToken({
            idToken:  credential,
            audience: process.env.GOOGLE_CLIENT_ID,
        });
        payload = ticket.getPayload();
    } catch {
        return res.status(401).json({ error: 'Invalid Google token' });
    }

    const { email, name, sub: googleId } = payload;
    const users = getCollection(req);

    // Link to existing account (by email) or create a new one
    let user = await users.findOne({ email: email.toLowerCase() });
    if (!user) {
        const { insertedId } = await users.insertOne({
            email:       email.toLowerCase(),
            name,
            googleId,
            vaultCanary: null,
            provider:    'google',
            createdAt:   new Date(),
        });
        user = { _id: insertedId, email: email.toLowerCase(), name, vaultCanary: null };
    } else if (!user.googleId) {
        // Link Google to existing local account
        await users.updateOne({ _id: user._id }, { $set: { googleId, provider: 'google_linked' } });
    }

    const kdfSalt = await ensureKdfSalt(users, user);
    issueToken(res, user._id);
    res.json({ user: formatUser(user, kdfSalt) });
});

// ── POST /api/auth/logout ─────────────────────────────────────────────────────
router.post('/logout', (_req, res) => {
    const { httpOnly, sameSite, secure, path } = COOKIE_OPTS;
    res.clearCookie('authToken', { httpOnly, sameSite, secure, path });
    res.json({ ok: true });
});

// ── GET /api/auth/me ──────────────────────────────────────────────────────────
// Let the frontend re-hydrate user info after a page refresh.
const authenticate = require('../middleware/authenticate');
router.get('/me', authenticate, async (req, res) => {
    try {
        const { ObjectId } = require('mongodb');
        const users = getCollection(req);
        const user  = await users.findOne(
            { _id: new ObjectId(req.userId) },
            { projection: { passwordHash: 0 } }
        );
        if (!user) return res.status(401).json({ error: 'User not found' });
        const kdfSalt = await ensureKdfSalt(users, user);
        res.json({ user: formatUser(user, kdfSalt) });
    } catch {
        return res.status(401).json({ error: 'Invalid session' });
    }
});

// ── PUT /api/auth/vault-canary ────────────────────────────────────────────────
// Saves the user's encrypted vaultCanary only when it is not yet set.
router.put('/vault-canary', authenticate, async (req, res) => {
    const { vaultCanary } = req.body;
    if (!isValidVaultCanary(vaultCanary)) {
        return res.status(400).json({ error: 'Valid AES-GCM vaultCanary payload is required' });
    }

    const cleanCanary = {
        ciphertext: vaultCanary.ciphertext,
        iv:         vaultCanary.iv,
        alg:        'AES-GCM',
    };

    try {
        const { ObjectId } = require('mongodb');
        const users = getCollection(req);
        const result = await users.updateOne(
            {
                _id: new ObjectId(req.userId),
                $or: [{ vaultCanary: null }, { vaultCanary: { $exists: false } }],
            },
            { $set: { vaultCanary: cleanCanary } }
        );

        if (result.matchedCount === 0) {
            return res.status(409).json({ error: 'Vault canary is already set' });
        }

        res.json({ vaultCanary: cleanCanary });
    } catch {
        return res.status(401).json({ error: 'Invalid session' });
    }
});

module.exports = router;
