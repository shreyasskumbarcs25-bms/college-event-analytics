const { getPool, getDbStatus } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');

function validateRegistration(data) {
    const errors = [];

    if (data.student_id === undefined || data.student_id === null || data.student_id === '') {
        errors.push('Student ID is required');
    } else if (!Number.isInteger(Number(data.student_id)) || Number(data.student_id) <= 0) {
        errors.push('Student ID must be a positive integer');
    }

    if (data.ticket_id === undefined || data.ticket_id === null || data.ticket_id === '') {
        errors.push('Ticket ID is required');
    } else if (!Number.isInteger(Number(data.ticket_id)) || Number(data.ticket_id) <= 0) {
        errors.push('Ticket ID must be a positive integer');
    }

    if (data.registration_time !== undefined && data.registration_time !== null && data.registration_time !== '') {
        if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(data.registration_time)) {
            errors.push('Registration time must be in YYYY-MM-DD HH:MM:SS format');
        }
    }

    if (data.status !== undefined && data.status !== null) {
        if (String(data.status).length > 30) {
            errors.push('Status cannot exceed 30 characters');
        }
    }

    return errors;
}

const getRegistrations = asyncHandler(async (req, res) => {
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
                r.registration_id,
                r.student_id,
                r.ticket_id,
                r.registration_time,
                r.status,
                s.first_name AS student_first_name,
                s.last_name AS student_last_name,
                s.email AS student_email,
                t.name AS ticket_name,
                t.price AS ticket_price,
                e.title AS event_title,
                e.event_id
            FROM registrations r
            LEFT JOIN students s ON r.student_id = s.student_id
            LEFT JOIN tickets t ON r.ticket_id = t.ticket_id
            LEFT JOIN events e ON t.event_id = e.event_id
            ORDER BY r.registration_time DESC
        `);

        return res.status(200).json({
            success: true,
            message: 'Registrations retrieved successfully',
            data: rows
        });
    } catch (err) {
        throw err;
    }
});

const getRegistrationById = asyncHandler(async (req, res) => {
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
            message: 'Invalid registration ID',
            error: 'Validation error'
        });
    }

    try {
        const pool = getPool();
        const [rows] = await pool.execute(`
            SELECT 
                r.registration_id,
                r.student_id,
                r.ticket_id,
                r.registration_time,
                r.status,
                s.first_name AS student_first_name,
                s.last_name AS student_last_name,
                s.email AS student_email,
                t.name AS ticket_name,
                t.price AS ticket_price,
                e.title AS event_title,
                e.event_id
            FROM registrations r
            LEFT JOIN students s ON r.student_id = s.student_id
            LEFT JOIN tickets t ON r.ticket_id = t.ticket_id
            LEFT JOIN events e ON t.event_id = e.event_id
            WHERE r.registration_id = ?
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Registration not found',
                error: 'Not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Registration retrieved successfully',
            data: rows[0]
        });
    } catch (err) {
        throw err;
    }
});

const createRegistration = asyncHandler(async (req, res) => {
    const dbStatus = getDbStatus();
    if (!dbStatus.available) {
        return res.status(503).json({
            success: false,
            message: 'Database connection unavailable',
            error: 'Service temporarily unavailable'
        });
    }

    const errors = validateRegistration(req.body);
    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            error: errors.join(', ')
        });
    }

    const { student_id, ticket_id, registration_time, status } = req.body;

    try {
        const pool = getPool();
        const [result] = await pool.execute(`
            INSERT INTO registrations (student_id, ticket_id, registration_time, status)
            VALUES (?, ?, ?, ?)
        `, [
            student_id,
            ticket_id,
            registration_time || new Date().toISOString().slice(0, 19).replace('T', ' '),
            status || 'confirmed'
        ]);

        const [rows] = await pool.execute(`
            SELECT 
                r.registration_id,
                r.student_id,
                r.ticket_id,
                r.registration_time,
                r.status,
                s.first_name AS student_first_name,
                s.last_name AS student_last_name,
                t.name AS ticket_name,
                e.title AS event_title
            FROM registrations r
            LEFT JOIN students s ON r.student_id = s.student_id
            LEFT JOIN tickets t ON r.ticket_id = t.ticket_id
            LEFT JOIN events e ON t.event_id = e.event_id
            WHERE r.registration_id = ?
        `, [result.insertId]);

        return res.status(201).json({
            success: true,
            message: 'Registration created successfully',
            data: rows[0]
        });
    } catch (err) {
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                success: false,
                message: 'Invalid student ID or ticket ID',
                error: 'Foreign key constraint violation'
            });
        }
        throw err;
    }
});

const getRegistrationsByEvent = asyncHandler(async (req, res) => {
    const dbStatus = getDbStatus();
    if (!dbStatus.available) {
        return res.status(503).json({
            success: false,
            message: 'Database connection unavailable',
            error: 'Service temporarily unavailable'
        });
    }

    const { eventId } = req.params;
    if (!Number.isInteger(Number(eventId)) || Number(eventId) <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid event ID',
            error: 'Validation error'
        });
    }

    try {
        const pool = getPool();
        const [rows] = await pool.execute(`
            SELECT 
                r.registration_id,
                r.student_id,
                r.ticket_id,
                r.registration_time,
                r.status,
                s.first_name AS student_first_name,
                s.last_name AS student_last_name,
                s.email AS student_email,
                t.name AS ticket_name,
                t.price AS ticket_price
            FROM registrations r
            LEFT JOIN students s ON r.student_id = s.student_id
            LEFT JOIN tickets t ON r.ticket_id = t.ticket_id
            WHERE t.event_id = ?
            ORDER BY r.registration_time DESC
        `, [eventId]);

        return res.status(200).json({
            success: true,
            message: 'Registrations for event retrieved successfully',
            data: rows
        });
    } catch (err) {
        throw err;
    }
});

const getRegistrationsByStudent = asyncHandler(async (req, res) => {
    const dbStatus = getDbStatus();
    if (!dbStatus.available) {
        return res.status(503).json({
            success: false,
            message: 'Database connection unavailable',
            error: 'Service temporarily unavailable'
        });
    }

    const { studentId } = req.params;
    if (!Number.isInteger(Number(studentId)) || Number(studentId) <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid student ID',
            error: 'Validation error'
        });
    }

    try {
        const pool = getPool();
        const [rows] = await pool.execute(`
            SELECT 
                r.registration_id,
                r.student_id,
                r.ticket_id,
                r.registration_time,
                r.status,
                t.name AS ticket_name,
                t.price AS ticket_price,
                e.title AS event_title,
                e.event_id,
                e.start_time AS event_start_time
            FROM registrations r
            LEFT JOIN tickets t ON r.ticket_id = t.ticket_id
            LEFT JOIN events e ON t.event_id = e.event_id
            WHERE r.student_id = ?
            ORDER BY r.registration_time DESC
        `, [studentId]);

        return res.status(200).json({
            success: true,
            message: 'Registrations for student retrieved successfully',
            data: rows
        });
    } catch (err) {
        throw err;
    }
});

const deleteRegistration = asyncHandler(async (req, res) => {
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
            message: 'Invalid registration ID',
            error: 'Validation error'
        });
    }

    try {
        const pool = getPool();
        const [result] = await pool.execute(
            'DELETE FROM registrations WHERE registration_id = ?',
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Registration not found',
                error: 'Not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Registration deleted successfully'
        });
    } catch (err) {
        if (err.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                success: false,
                message: 'Cannot delete registration because related attendance or payment records exist',
                error: 'Foreign key constraint violation'
            });
        }
        throw err;
    }
});

module.exports = {
    getRegistrations,
    getRegistrationById,
    createRegistration,
    getRegistrationsByEvent,
    getRegistrationsByStudent,
    deleteRegistration
};