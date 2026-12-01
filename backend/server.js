require('dotenv').config();

const express      = require('express');
const { MongoClient } = require('mongodb');
const cors         = require('cors');
const cookieParser = require('cookie-parser');

const authRoutes      = require('./routes/auth');
const passwordRoutes  = require('./routes/passwords');

const app  = express();
const PORT = process.env.PORT || 3000;

// ── CORS — allow the React dev server to send cookies ─────────────────────────
app.use(cors({
    origin:      process.env.CLIENT_ORIGIN || 'http://localhost:5173',
    credentials: true,                       // required for HttpOnly cookies
}));

app.use(express.json());
app.use(cookieParser());

// ── MongoDB connection ─────────────────────────────────────────────────────────
const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://localhost:27017');

async function start() {
    await client.connect();
    const db = client.db('vaultix');
    console.log('✅ Connected to MongoDB');

    // Indexes — safe to call repeatedly (idempotent)
    await db.collection('users').createIndex({ email: 1 }, { unique: true });
    await db.collection('passwords').createIndex({ userId: 1 });

    // Expose db to route handlers via app.locals
    app.locals.db = db;

    // ── Routes ────────────────────────────────────────────────────────────────
    app.use('/api/auth',      authRoutes);
    app.use('/api/passwords', passwordRoutes);

    // Safe healthcheck (all vault data is strictly scoped under /api/passwords)
    app.get('/', (_req, res) => {
        res.json({ ok: true, service: 'vaultix-api' });
    });

    app.listen(PORT, () =>
        console.log(`🚀 VaultIX backend running on http://localhost:${PORT}`)
    );
}

start().catch(err => {
    console.error('Failed to start server:', err);
    process.exit(1);
});
