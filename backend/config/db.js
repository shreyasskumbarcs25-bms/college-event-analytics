const path = require('path');
const mysql = require('mysql2/promise');

if (!process.env.DB_HOST && !process.env.DB_NAME) {
    require('dotenv').config({ path: path.resolve(__dirname, '..', '..', '.env') });
}

const CONNECTION_ERROR_CODES = new Set([
    'ECONNREFUSED',
    'PROTOCOL_CONNECTION_LOST',
    'ECONNRESET',
    'ETIMEDOUT',
    'EACCES',
    'ER_ACCESS_DENIED_ERROR',
    'ER_BAD_DB_ERROR',
    'ENOTFOUND'
]);

const RETRY_COOLDOWN_MS = 1000;

let pool = null;
let isDbAvailable = false;
let lastFailedCheckAt = 0;

/**
 * Lazily initializes and returns the MySQL connection pool.
 */
function createPool() {
    if (pool) {
        return pool;
    }

    const parsedPort = parseInt(process.env.DB_PORT, 10);
    const dbConfig = {
        host: process.env.DB_HOST || 'localhost',
        port: Number.isInteger(parsedPort) && parsedPort > 0 ? parsedPort : 3306,
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'college_event_analytics',
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        connectTimeout: 2000,
        enableKeepAlive: true,
        keepAliveInitialDelay: 0,
        charset: 'utf8mb4',
        // Return DATETIME/TIMESTAMP values as plain 'YYYY-MM-DD HH:MM:SS' strings
        // so no implicit UTC conversion shifts wall-clock times in transit.
        dateStrings: true
    };

    pool = mysql.createPool(dbConfig);

    pool.on('error', (err) => {
        console.error('Database pool error:', err.code || err.message);
        if (CONNECTION_ERROR_CODES.has(err.code)) {
            markDbUnavailable();
        }
    });

    return pool;
}

/**
 * Marks the database connection state as unavailable.
 */
function markDbUnavailable() {
    isDbAvailable = false;
    lastFailedCheckAt = Date.now();
}

/**
 * Actively pings MySQL and updates availability state.
 * @returns {Promise<boolean>}
 */
async function testConnection() {
    try {
        const p = createPool();
        const connection = await p.getConnection();
        try {
            await connection.ping();
        } finally {
            connection.release();
        }
        isDbAvailable = true;
        lastFailedCheckAt = 0;
        return true;
    } catch (err) {
        markDbUnavailable();
        return false;
    }
}

/**
 * Ensures the DB pool is reachable, attempting a throttled reconnect if previously offline.
 * @returns {Promise<boolean>}
 */
async function ensureDbConnection() {
    if (isDbAvailable) {
        return true;
    }
    if (Date.now() - lastFailedCheckAt < RETRY_COOLDOWN_MS) {
        return false;
    }
    return testConnection();
}

function getPool() {
    if (!pool) {
        createPool();
    }
    return pool;
}

function getDbStatus() {
    return {
        configured: !!(process.env.DB_HOST && process.env.DB_USER && process.env.DB_NAME),
        available: isDbAvailable
    };
}

/**
 * Sends a 503 response if the database is unavailable.
 * @param {import('express').Response} res
 * @returns {Promise<boolean>} true if DB is ready, false if 503 was sent
 */
async function ensureDbOrRespond(res) {
    const ok = await ensureDbConnection();
    if (!ok) {
        res.status(503).json({
            success: false,
            message: 'Database connection unavailable',
            error: 'Service temporarily unavailable'
        });
        return false;
    }
    return true;
}

/**
 * Closes the active MySQL pool during graceful shutdown.
 */
async function closePool() {
    if (pool) {
        const currentPool = pool;
        pool = null;
        isDbAvailable = false;
        await currentPool.end();
    }
}

module.exports = {
    CONNECTION_ERROR_CODES,
    createPool,
    getPool,
    testConnection,
    ensureDbConnection,
    ensureDbOrRespond,
    markDbUnavailable,
    getDbStatus,
    closePool
};
