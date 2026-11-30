const express = require('express');
const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '..', '.env') });

const { testConnection, getDbStatus, closePool } = require('./config/db');
const { errorHandler } = require('./middleware/errorHandler');

const departmentRoutes = require('./routes/departmentRoutes');
const studentRoutes = require('./routes/studentRoutes');
const venueRoutes = require('./routes/venueRoutes');
const eventRoutes = require('./routes/eventRoutes');
const ticketRoutes = require('./routes/ticketRoutes');
const registrationRoutes = require('./routes/registrationRoutes');
const attendanceRoutes = require('./routes/attendanceRoutes');
const paymentRoutes = require('./routes/paymentRoutes');
const analyticsRoutes = require('./routes/analyticsRoutes');

const app = express();
const PORT = parseInt(process.env.PORT, 10) || 3000;

// Security headers without external dependencies
app.use((req, res, next) => {
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin');
    res.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
    res.setHeader('Cross-Origin-Opener-Policy', 'same-origin');
    next();
});

// Optional CORS configuration via CORS_ORIGIN environment variable
app.use((req, res, next) => {
    const allowedOrigin = process.env.CORS_ORIGIN;
    if (allowedOrigin) {
        res.setHeader('Access-Control-Allow-Origin', allowedOrigin);
        res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
        res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
        if (req.method === 'OPTIONS') {
            return res.sendStatus(204);
        }
    }
    return next();
});

// Lightweight in-memory rate limiter for /api routes
const RATE_LIMIT_WINDOW_MS = 60 * 1000;
const RATE_LIMIT_MAX = parseInt(process.env.RATE_LIMIT_MAX, 10) || 600;
const rateBuckets = new Map();

app.use('/api', (req, res, next) => {
    if (process.env.NODE_ENV === 'test') {
        return next();
    }
    const now = Date.now();
    const key = req.ip || 'unknown';
    let entry = rateBuckets.get(key);
    if (!entry || now > entry.resetAt) {
        entry = { count: 0, resetAt: now + RATE_LIMIT_WINDOW_MS };
        rateBuckets.set(key, entry);
    }
    entry.count += 1;
    if (entry.count > RATE_LIMIT_MAX) {
        return res.status(429).json({
            success: false,
            message: 'Too many requests. Please slow down and try again.',
            error: 'Rate limit exceeded'
        });
    }
    return next();
});

app.use(express.json({ limit: '100kb' }));

const frontendPath = path.resolve(__dirname, '..', 'frontend');
app.use(express.static(frontendPath));

app.use('/api/departments', departmentRoutes);
app.use('/api/students', studentRoutes);
app.use('/api/venues', venueRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api/registrations', registrationRoutes);
app.use('/api/attendance', attendanceRoutes);
app.use('/api/payments', paymentRoutes);
app.use('/api/analytics', analyticsRoutes);
// Neutral alias: some browser extensions/ad-blockers match "analytics" in URLs
// and abort the request. Both prefixes serve the same handlers.
app.use('/api/insights', analyticsRoutes);

app.get('/api/health', (req, res) => {
    res.json({
        success: true,
        message: 'Backend is running',
        project: 'College Event Registration & Participation Analytics System'
    });
});

app.get('/api/health/db', async (req, res) => {
    await testConnection();
    const dbStatus = getDbStatus();
    res.json({
        success: true,
        message: 'Database health check',
        data: {
            configured: dbStatus.configured,
            available: dbStatus.available
        }
    });
});

// Catch-all JSON 404 handler for unknown API routes
app.use('/api', (req, res) => {
    res.status(404).json({
        success: false,
        message: `API endpoint not found: ${req.method} ${req.originalUrl}`,
        error: 'Not found'
    });
});

app.use(errorHandler);

async function startServer() {
    const dbConnected = await testConnection();
    const server = app.listen(PORT, () => {
        console.log(`Server is running on http://localhost:${PORT}`);
        console.log(`Database connected: ${dbConnected}`);
        console.log(`Health check: http://localhost:${PORT}/api/health`);
        console.log(`Database health: http://localhost:${PORT}/api/health/db`);
    });

    const shutdown = async (signal) => {
        console.log(`\nReceived ${signal}. Shutting down gracefully...`);
        server.close(async () => {
            try {
                await closePool();
            } catch (err) {
                console.error('Error closing database pool:', err.message);
            }
            process.exit(0);
        });
    };

    process.once('SIGINT', () => shutdown('SIGINT'));
    process.once('SIGTERM', () => shutdown('SIGTERM'));
    return server;
}

if (require.main === module) {
    startServer().catch((err) => {
        console.error('Failed to start server:', err);
        process.exit(1);
    });
}

process.on('unhandledRejection', (err) => {
    console.error('Unhandled promise rejection:', err);
});

module.exports = { app, startServer };