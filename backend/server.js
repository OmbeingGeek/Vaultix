require('dotenv').config();

const express         = require('express');
const { MongoClient } = require('mongodb');
const cors            = require('cors');
const cookieParser    = require('cookie-parser');

const authRoutes      = require('./routes/auth');
const passwordRoutes  = require('./routes/passwords');

const app  = express();
const PORT = process.env.PORT || 3000;

if (process.env.NODE_ENV === 'production') {
    app.set('trust proxy', 1);
}

// ── CORS — support comma-separated CLIENT_URL origins with credentials ────────
const rawOrigins = process.env.CLIENT_URL || process.env.CLIENT_ORIGIN || '';
const allowedOrigins = [
    ...new Set([
        'http://localhost:5173',
        'https://vaultix-rosy.vercel.app',
        ...rawOrigins
            .split(',')
            .map(origin => origin.trim().replace(/\/+$/, ''))
            .filter(Boolean),
    ]),
];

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

// ── MongoDB connection (cached across serverless invocations) ─────────────────
const client = new MongoClient(process.env.MONGODB_URI || 'mongodb://localhost:27017');
let cachedDb = null;
let connectPromise = null;

async function connectToDatabase() {
    if (cachedDb) return cachedDb;
    if (!connectPromise) {
        connectPromise = (async () => {
            await client.connect();
            const db = client.db('vaultix');
            // Indexes — safe to call repeatedly (idempotent)
            await db.collection('users').createIndex({ email: 1 }, { unique: true });
            await db.collection('passwords').createIndex({ userId: 1 });
            cachedDb = db;
            app.locals.db = db;
            return db;
        })().catch(err => {
            connectPromise = null;
            throw err;
        });
    }
    return connectPromise;
}

// ── Routes ────────────────────────────────────────────────────────────────────
app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
});

app.get('/', (_req, res) => {
    res.json({ ok: true, service: 'vaultix-api' });
});

async function ensureDb(_req, res, next) {
    try {
        if (!app.locals.db) {
            await connectToDatabase();
        }
        next();
    } catch (err) {
        console.error('MongoDB connection error:', err);
        res.status(500).json({ error: 'Database connection failed' });
    }
}

app.use('/api/auth',      ensureDb, authRoutes);
app.use('/api/passwords', ensureDb, passwordRoutes);

// ── Local dev server (skipped when imported by Vercel) ────────────────────────
if (require.main === module) {
    connectToDatabase()
        .then(() => {
            console.log('✅ Connected to MongoDB');
            app.listen(PORT, () =>
                console.log(`🚀 VaultIX backend running on http://localhost:${PORT}`)
            );
        })
        .catch(err => {
            console.error('Failed to start server:', err);
            process.exit(1);
        });
}

module.exports = app;
