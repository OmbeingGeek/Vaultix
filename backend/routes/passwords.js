const express      = require('express');
const { ObjectId } = require('mongodb');
const authenticate = require('../middleware/authenticate');

const router = express.Router();

// All vault routes require a valid session
router.use(authenticate);

function col(req) {
    return req.app.locals.db.collection('passwords');
}

// ── GET /api/passwords ────────────────────────────────────────────────────────
router.get('/', async (req, res) => {
    const entries = await col(req).find({ userId: req.userId }).toArray();
    res.json(entries);
});

// ── POST /api/passwords ───────────────────────────────────────────────────────
router.post('/', async (req, res) => {
    const { id, site, username, password } = req.body;
    if (!site || !username || !password) {
        return res.status(400).json({ error: 'site, username, and password are required' });
    }
    const doc = { id, site, username, password, userId: req.userId, createdAt: new Date() };
    const result = await col(req).insertOne(doc);
    res.status(201).json({ success: true, result });
});

// ── PUT /api/passwords/:id ────────────────────────────────────────────────────
router.put('/:id', async (req, res) => {
    const { id } = req.params;
    const { site, username, password } = req.body;
    if (!site || !username || !password) {
        return res.status(400).json({ error: 'site, username, and password are required' });
    }
    const result = await col(req).updateOne(
        { id, userId: req.userId },            // userId scoping prevents cross-user edits
        { $set: { site, username, password, updatedAt: new Date() } }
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
