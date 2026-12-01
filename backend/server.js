require('dotenv').config();

const express      = require('express');
const { MongoClient } = require('mongodb');
const cors         = require('cors');
const cookieParser = require('cookie-parser');

const authRoutes      = require('./routes/auth');
const passwordRoutes  = require('./routes/passwords');

const app  = express();
const PORT = process.env.PORT || 3000;

if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
}

// ── CORS — support comma-separated CLIENT_URL origins with credentials ────────
const rawOrigins = process.env.CLIENT_URL || process.env.CLIENT_ORIGIN || 'http://localhost:5173';
const allowedOrigins = rawOrigins
    .split(',')
    .map(origin => origin.trim().replace(/\/+$/, ''))
    .filter(Boolean);

app.use(cors({
    origin(origin, callback) {
        if (!origin || allowedOrigins.includes(origin.replace(/\/+$/, ''))) {
            return callback(null, true);
        }
        return callback(new Error(`Origin ${origin} not allowed by CORS`));
    },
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
    app.get('/api/health', (_req, res) => {
        res.json({ status: 'ok' });
    });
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
