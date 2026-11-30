const mysql = require('mysql2/promise');
require('dotenv').config({ path: require('path').resolve(__dirname, '..', '..', '.env') });

let pool = null;
let isDbAvailable = false;

function createPool() {
    if (pool) {
        return pool;
    }

    const dbConfig = {
        host: process.env.DB_HOST || 'localhost',
        port: process.env.DB_PORT || 3306,
        user: process.env.DB_USER || 'root',
        password: process.env.DB_PASSWORD || '',
        database: process.env.DB_NAME || 'college_event_analytics',
        waitForConnections: true,
        connectionLimit: 10,
        queueLimit: 0,
        enableKeepAlive: true,
        keepAliveInitialDelay: 0,
        charset: 'utf8mb4'
    };

    pool = mysql.createPool(dbConfig);

    pool.on('error', (err) => {
        console.error('Database pool error:', err.code || err.message);
        if (err.code === 'PROTOCOL_CONNECTION_LOST' || err.code === 'ECONNREFUSED') {
            isDbAvailable = false;
        }
    });

    return pool;
}

async function testConnection() {
    try {
        const p = createPool();
        const connection = await p.getConnection();
        await connection.ping();
        connection.release();
        isDbAvailable = true;
        return true;
    } catch (err) {
        isDbAvailable = false;
        return false;
    }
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

module.exports = {
    createPool,
    getPool,
    testConnection,
    getDbStatus
};