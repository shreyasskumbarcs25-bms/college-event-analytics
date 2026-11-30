const { getPool, ensureDbOrRespond } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');
const {
    REGISTRATION_STATUSES,
    ensureObjectBody,
    isPositiveInt,
    isValidDateTime,
    formatLocalDateTime,
    parseIdParam,
    sendValidationError
} = require('../utils/validators');

const REGISTRATION_SELECT = `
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
`;

function validateRegistration(data, isUpdate = false) {
    const errors = [];

    if (!isUpdate) {
        if (data.student_id === undefined || data.student_id === null || data.student_id === '') {
            errors.push('Student ID is required');
        } else if (!isPositiveInt(data.student_id)) {
            errors.push('Student ID must be a positive integer');
        }

        if (data.ticket_id === undefined || data.ticket_id === null || data.ticket_id === '') {
            errors.push('Ticket ID is required');
        } else if (!isPositiveInt(data.ticket_id)) {
            errors.push('Ticket ID must be a positive integer');
        }
    }

    if (data.registration_time !== undefined && data.registration_time !== null && String(data.registration_time).trim() !== '') {
        if (!isValidDateTime(String(data.registration_time).trim())) {
            errors.push('Registration time must be a valid date in YYYY-MM-DD HH:MM:SS format');
        }
    }

    if (data.status !== undefined && data.status !== null && String(data.status).trim() !== '') {
        if (typeof data.status !== 'string' || !REGISTRATION_STATUSES.includes(data.status.trim())) {
            errors.push(`Status must be one of: ${REGISTRATION_STATUSES.join(', ')}`);
        }
    } else if (isUpdate && data.status !== undefined) {
        errors.push(`Status must be one of: ${REGISTRATION_STATUSES.join(', ')}`);
    }

    return errors;
}

async function safeRollback(connection) {
    try {
        await connection.rollback();
    } catch (_) {
        // Ignore rollback errors if transaction wasn't started or connection dropped
    }
}

function toDateTimeString(val) {
    if (val instanceof Date) {
        return formatLocalDateTime(val);
    }
    return typeof val === 'string' ? val.trim() : '';
}

const getRegistrations = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const pool = getPool();
    const [rows] = await pool.execute(`${REGISTRATION_SELECT} ORDER BY r.registration_time DESC`);

    return res.status(200).json({
        success: true,
        message: 'Registrations retrieved successfully',
        data: rows
    });
});

const getRegistrationById = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'registration ID', res);
    if (!id) return;

    const pool = getPool();
    const [rows] = await pool.execute(`${REGISTRATION_SELECT} WHERE r.registration_id = ?`, [id]);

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
});

const createRegistration = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;
    if (!ensureObjectBody(req, res)) return;

    const errors = validateRegistration(req.body);
    if (errors.length > 0) {
        return sendValidationError(res, errors);
    }

    const studentId = Number(String(req.body.student_id).trim());
    const ticketId = Number(String(req.body.ticket_id).trim());
    const regTime = req.body.registration_time && String(req.body.registration_time).trim() !== ''
        ? String(req.body.registration_time).trim()
        : formatLocalDateTime(new Date());
    const regStatus = req.body.status && String(req.body.status).trim() !== ''
        ? String(req.body.status).trim()
        : 'confirmed';

    const pool = getPool();
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [ticketRows] = await connection.execute(`
            SELECT 
                t.ticket_id,
                t.event_id,
                t.quantity_available,
                t.sale_start,
                t.sale_end,
                e.status AS event_status,
                v.capacity AS venue_capacity
            FROM tickets t
            INNER JOIN events e ON t.event_id = e.event_id
            INNER JOIN venues v ON e.venue_id = v.venue_id
            WHERE t.ticket_id = ?
            FOR UPDATE
        `, [ticketId]);

        if (ticketRows.length === 0) {
            await safeRollback(connection);
            return res.status(400).json({
                success: false,
                message: 'Invalid ticket ID',
                error: 'Foreign key constraint violation'
            });
        }

        const ticket = ticketRows[0];
        if (ticket.event_status === 'cancelled') {
            await safeRollback(connection);
            return res.status(400).json({
                success: false,
                message: 'Cannot register for a cancelled event',
                error: 'Business rule violation'
            });
        }

        if (regStatus !== 'cancelled') {
            // Completed events are treated as historical records: administrators may
            // backfill registrations, so the live sale window is only enforced for
            // events that are still planned or ongoing.
            if (ticket.event_status !== 'completed') {
                const now = formatLocalDateTime(new Date());
                const saleStart = toDateTimeString(ticket.sale_start);
                const saleEnd = toDateTimeString(ticket.sale_end);
                if (saleStart && now < saleStart) {
                    await safeRollback(connection);
                    return res.status(400).json({
                        success: false,
                        message: 'Ticket sales have not started yet',
                        error: 'Business rule violation'
                    });
                }
                if (saleEnd && now > saleEnd) {
                    await safeRollback(connection);
                    return res.status(400).json({
                        success: false,
                        message: 'Ticket sales have ended',
                        error: 'Business rule violation'
                    });
                }
            }

            if (ticket.quantity_available <= 0) {
                await safeRollback(connection);
                return res.status(409).json({
                    success: false,
                    message: 'Ticket is sold out',
                    error: 'Insufficient ticket inventory'
                });
            }

            const [capRows] = await connection.execute(`
                SELECT COUNT(*) AS active_count
                FROM registrations r
                INNER JOIN tickets t ON r.ticket_id = t.ticket_id
                WHERE t.event_id = ? AND r.status <> 'cancelled'
            `, [ticket.event_id]);

            if (capRows[0].active_count >= ticket.venue_capacity) {
                await safeRollback(connection);
                return res.status(409).json({
                    success: false,
                    message: 'Event has reached venue capacity',
                    error: 'Venue capacity exceeded'
                });
            }

            await connection.execute(
                'UPDATE tickets SET quantity_available = quantity_available - 1 WHERE ticket_id = ?',
                [ticketId]
            );
        }

        const [result] = await connection.execute(`
            INSERT INTO registrations (student_id, ticket_id, registration_time, status)
            VALUES (?, ?, ?, ?)
        `, [studentId, ticketId, regTime, regStatus]);

        await connection.commit();

        const [rows] = await pool.execute(`${REGISTRATION_SELECT} WHERE r.registration_id = ?`, [result.insertId]);

        return res.status(201).json({
            success: true,
            message: 'Registration created successfully',
            data: rows[0]
        });
    } catch (err) {
        await safeRollback(connection);
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                success: false,
                message: 'Invalid student ID or ticket ID',
                error: 'Foreign key constraint violation'
            });
        }
        throw err;
    } finally {
        connection.release();
    }
});

const updateRegistration = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'registration ID', res);
    if (!id) return;
    if (!ensureObjectBody(req, res)) return;

    const errors = validateRegistration(req.body, true);
    if (errors.length > 0) {
        return sendValidationError(res, errors);
    }

    const updates = [];
    const values = [];

    if (req.body.status !== undefined) {
        updates.push('status = ?');
        values.push(req.body.status.trim());
    }
    if (req.body.registration_time !== undefined && String(req.body.registration_time).trim() !== '') {
        updates.push('registration_time = ?');
        values.push(String(req.body.registration_time).trim());
    }

    if (updates.length === 0) {
        return sendValidationError(res, ['No valid fields to update']);
    }

    const pool = getPool();
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [existingRows] = await connection.execute(`
            SELECT 
                r.registration_id,
                r.ticket_id,
                r.status,
                t.event_id,
                t.quantity_available,
                e.status AS event_status,
                v.capacity AS venue_capacity
            FROM registrations r
            INNER JOIN tickets t ON r.ticket_id = t.ticket_id
            INNER JOIN events e ON t.event_id = e.event_id
            INNER JOIN venues v ON e.venue_id = v.venue_id
            WHERE r.registration_id = ?
            FOR UPDATE
        `, [id]);

        if (existingRows.length === 0) {
            await safeRollback(connection);
            return res.status(404).json({
                success: false,
                message: 'Registration not found',
                error: 'Not found'
            });
        }

        const existing = existingRows[0];
        const nextStatus = req.body.status !== undefined ? req.body.status.trim() : existing.status;

        // Adjust ticket inventory when toggling between active and cancelled
        if (existing.status !== 'cancelled' && nextStatus === 'cancelled') {
            await connection.execute(
                'UPDATE tickets SET quantity_available = quantity_available + 1 WHERE ticket_id = ?',
                [existing.ticket_id]
            );
        } else if (existing.status === 'cancelled' && nextStatus !== 'cancelled') {
            if (existing.event_status === 'cancelled') {
                await safeRollback(connection);
                return res.status(400).json({
                    success: false,
                    message: 'Cannot reactivate registration for a cancelled event',
                    error: 'Business rule violation'
                });
            }
            if (existing.quantity_available <= 0) {
                await safeRollback(connection);
                return res.status(409).json({
                    success: false,
                    message: 'Ticket is sold out',
                    error: 'Insufficient ticket inventory'
                });
            }
            const [capRows] = await connection.execute(`
                SELECT COUNT(*) AS active_count
                FROM registrations r
                INNER JOIN tickets t ON r.ticket_id = t.ticket_id
                WHERE t.event_id = ? AND r.status <> 'cancelled'
            `, [existing.event_id]);

            if (capRows[0].active_count >= existing.venue_capacity) {
                await safeRollback(connection);
                return res.status(409).json({
                    success: false,
                    message: 'Event has reached venue capacity',
                    error: 'Venue capacity exceeded'
                });
            }

            await connection.execute(
                'UPDATE tickets SET quantity_available = quantity_available - 1 WHERE ticket_id = ?',
                [existing.ticket_id]
            );
        }

        values.push(id);
        await connection.execute(
            `UPDATE registrations SET ${updates.join(', ')} WHERE registration_id = ?`,
            values
        );

        await connection.commit();

        const [rows] = await pool.execute(`${REGISTRATION_SELECT} WHERE r.registration_id = ?`, [id]);

        return res.status(200).json({
            success: true,
            message: 'Registration updated successfully',
            data: rows[0]
        });
    } catch (err) {
        await safeRollback(connection);
        throw err;
    } finally {
        connection.release();
    }
});

const getRegistrationsByEvent = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const eventId = parseIdParam(req.params.eventId, 'event ID', res);
    if (!eventId) return;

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
});

const getRegistrationsByStudent = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const studentId = parseIdParam(req.params.studentId, 'student ID', res);
    if (!studentId) return;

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
});

const deleteRegistration = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'registration ID', res);
    if (!id) return;

    const pool = getPool();
    const connection = await pool.getConnection();

    try {
        await connection.beginTransaction();

        const [existingRows] = await connection.execute(
            'SELECT registration_id, ticket_id, status FROM registrations WHERE registration_id = ? FOR UPDATE',
            [id]
        );

        if (existingRows.length === 0) {
            await safeRollback(connection);
            return res.status(404).json({
                success: false,
                message: 'Registration not found',
                error: 'Not found'
            });
        }

        const existing = existingRows[0];
        await connection.execute('DELETE FROM registrations WHERE registration_id = ?', [id]);

        if (existing.status !== 'cancelled') {
            await connection.execute(
                'UPDATE tickets SET quantity_available = quantity_available + 1 WHERE ticket_id = ?',
                [existing.ticket_id]
            );
        }

        await connection.commit();

        return res.status(200).json({
            success: true,
            message: 'Registration deleted successfully',
            data: { registration_id: id }
        });
    } catch (err) {
        await safeRollback(connection);
        if (err.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                success: false,
                message: 'Cannot delete registration because related attendance or payment records exist',
                error: 'Foreign key constraint violation'
            });
        }
        throw err;
    } finally {
        connection.release();
    }
});

module.exports = {
    getRegistrations,
    getRegistrationById,
    createRegistration,
    updateRegistration,
    getRegistrationsByEvent,
    getRegistrationsByStudent,
    deleteRegistration
};
