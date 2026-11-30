const { getPool, getDbStatus } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');

const getPayments = asyncHandler(async (req, res) => {
    const dbStatus = getDbStatus();
    if (!dbStatus.available) {
        return res.status(503).json({
            success: false,
            message: 'Database connection unavailable',
            error: 'Service temporarily unavailable'
        });
    }

    try {
        const pool = getPool();
        const [rows] = await pool.execute(`
            SELECT 
                p.payment_id,
                p.registration_id,
                p.amount,
                p.payment_method,
                p.payment_time,
                p.status,
                p.transaction_reference,
                r.student_id,
                s.first_name AS student_first_name,
                s.last_name AS student_last_name,
                t.name AS ticket_name,
                e.title AS event_title
            FROM payments p
            LEFT JOIN registrations r ON p.registration_id = r.registration_id
            LEFT JOIN students s ON r.student_id = s.student_id
            LEFT JOIN tickets t ON r.ticket_id = t.ticket_id
            LEFT JOIN events e ON t.event_id = e.event_id
            ORDER BY p.payment_time DESC
        `);

        return res.status(200).json({
            success: true,
            message: 'Payments retrieved successfully',
            data: rows
        });
    } catch (err) {
        throw err;
    }
});

const getPaymentById = asyncHandler(async (req, res) => {
    const dbStatus = getDbStatus();
    if (!dbStatus.available) {
        return res.status(503).json({
            success: false,
            message: 'Database connection unavailable',
            error: 'Service temporarily unavailable'
        });
    }

    const { id } = req.params;
    if (!Number.isInteger(Number(id)) || Number(id) <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid payment ID',
            error: 'Validation error'
        });
    }

    try {
        const pool = getPool();
        const [rows] = await pool.execute(`
            SELECT 
                p.payment_id,
                p.registration_id,
                p.amount,
                p.payment_method,
                p.payment_time,
                p.status,
                p.transaction_reference,
                r.student_id,
                s.first_name AS student_first_name,
                s.last_name AS student_last_name,
                t.name AS ticket_name,
                e.title AS event_title
            FROM payments p
            LEFT JOIN registrations r ON p.registration_id = r.registration_id
            LEFT JOIN students s ON r.student_id = s.student_id
            LEFT JOIN tickets t ON r.ticket_id = t.ticket_id
            LEFT JOIN events e ON t.event_id = e.event_id
            WHERE p.payment_id = ?
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Payment not found',
                error: 'Not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Payment retrieved successfully',
            data: rows[0]
        });
    } catch (err) {
        throw err;
    }
});

const getPaymentByRegistration = asyncHandler(async (req, res) => {
    const dbStatus = getDbStatus();
    if (!dbStatus.available) {
        return res.status(503).json({
            success: false,
            message: 'Database connection unavailable',
            error: 'Service temporarily unavailable'
        });
    }

    const { registrationId } = req.params;
    if (!Number.isInteger(Number(registrationId)) || Number(registrationId) <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid registration ID',
            error: 'Validation error'
        });
    }

    try {
        const pool = getPool();
        const [rows] = await pool.execute(`
            SELECT 
                p.payment_id,
                p.registration_id,
                p.amount,
                p.payment_method,
                p.payment_time,
                p.status,
                p.transaction_reference
            FROM payments p
            WHERE p.registration_id = ?
        `, [registrationId]);

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'No payment record found for this registration',
                error: 'Not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Payment retrieved successfully',
            data: rows[0]
        });
    } catch (err) {
        throw err;
    }
});

module.exports = {
    getPayments,
    getPaymentById,
    getPaymentByRegistration
};