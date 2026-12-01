const crypto       = require('crypto');
const express      = require('express');
const authenticate = require('../middleware/authenticate');

const router = express.Router();

// All vault routes require a valid session
router.use(authenticate);

function col(req) {
    return req.app.locals.db.collection('passwords');
}

function isValidEncryptedPayload(enc) {
    return (
        enc &&
        typeof enc === 'object' &&
        typeof enc.ciphertext === 'string' && enc.ciphertext.length > 0 &&
        typeof enc.iv === 'string' && enc.iv.length > 0 &&
        enc.alg === 'AES-GCM'
    );
}

// ── GET /api/passwords ────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
    const entries = await col(req).find({ userId: req.userId }).toArray();
    res.json(entries);
});

// ── POST /api/passwords ───────────────────────────────────────────────────────
router.post('/', async (req, res) => {
    const { site, username, password } = req.body;
    const id        = req.body.id || crypto.randomUUID();
    const encrypted = req.body.encrypted || req.body.encryptedPassword;
    const hasEncrypted = isValidEncryptedPayload(encrypted);
    const hasPlain     = typeof password === 'string' && password.length > 0;

    if (!site || !username || (!hasEncrypted && !hasPlain)) {
        return res.status(400).json({ error: 'site, username, and password or encrypted payload are required' });
    }

    const doc = {
        id,
        site,
        username,
        ...(hasEncrypted
            ? { encrypted: { ciphertext: encrypted.ciphertext, iv: encrypted.iv, alg: 'AES-GCM' } }
            : { password }),
        userId: req.userId,
        createdAt: new Date(),
    };
    const result = await col(req).insertOne(doc);
    res.status(201).json({ success: true, result });
});

// ── PUT /api/passwords/:id ────────────────────────────────────────────────────
router.put('/:id', async (req, res) => {
    const { id } = req.params;
    const { site, username, password } = req.body;
    const encrypted    = req.body.encrypted || req.body.encryptedPassword;
    const hasEncrypted = isValidEncryptedPayload(encrypted);
    const hasPlain     = typeof password === 'string' && password.length > 0;

    if (!site || !username || (!hasEncrypted && !hasPlain)) {
        return res.status(400).json({ error: 'site, username, and password or encrypted payload are required' });
    }

    const update = hasEncrypted
        ? {
            $set: {
                site,
                username,
                encrypted: { ciphertext: encrypted.ciphertext, iv: encrypted.iv, alg: 'AES-GCM' },
                updatedAt: new Date(),
            },
            $unset: { password: '' },
        }
        : {
            $set: { site, username, password, updatedAt: new Date() },
            $unset: { encrypted: '' },
        };

    const result = await col(req).updateOne(
        { id, userId: req.userId },            // userId scoping prevents cross-user edits
        update
    );
    if (result.matchedCount === 0) {
        return res.status(404).json({ error: 'Entry not found' });
    }
    res.json({ success: true, result });
});

// ── DELETE /api/passwords/:id ─────────────────────────────────────────────────
router.delete('/:id', async (req, res) => {
    const { id } = req.params;
    const result = await col(req).deleteOne({ id, userId: req.userId });
    if (result.deletedCount === 0) {
        return res.status(404).json({ error: 'Entry not found' });
    }
    res.json({ success: true, result });
});

module.exports = router;
