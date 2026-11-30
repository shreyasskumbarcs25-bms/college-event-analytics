const { getPool, ensureDbOrRespond } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');
const {
    EVENT_STATUSES,
    ensureObjectBody,
    isPositiveInt,
    isValidDateTime,
    parseLocalDateTimeMs,
    formatLocalDateTime,
    parseIdParam,
    sendValidationError
} = require('../utils/validators');

const EVENT_SELECT = `
    SELECT 
        e.event_id,
        e.title,
        e.description,
        e.start_time,
        e.end_time,
        e.status,
        e.organizer_id,
        e.venue_id,
        s.first_name AS organizer_first_name,
        s.last_name AS organizer_last_name,
        s.email AS organizer_email,
        v.name AS venue_name,
        v.address AS venue_address,
        v.city AS venue_city,
        v.capacity AS venue_capacity
    FROM events e
    LEFT JOIN students s ON e.organizer_id = s.student_id
    LEFT JOIN venues v ON e.venue_id = v.venue_id
`;

function toDateTimeString(val) {
    if (val instanceof Date) {
        return formatLocalDateTime(val);
    }
    return typeof val === 'string' ? val.trim() : '';
}

function validateEvent(data, isUpdate = false) {
    const errors = [];

    if (!isUpdate || data.title !== undefined) {
        if (typeof data.title !== 'string' || data.title.trim() === '') {
            errors.push('Event title is required');
        } else if (data.title.trim().length > 150) {
            errors.push('Event title cannot exceed 150 characters');
        }
    }

    const startValid = data.start_time !== undefined && isValidDateTime(String(data.start_time).trim());
    const endValid = data.end_time !== undefined && isValidDateTime(String(data.end_time).trim());

    if (!isUpdate || data.start_time !== undefined) {
        if (!data.start_time || String(data.start_time).trim() === '') {
            errors.push('Start time is required');
        } else if (!startValid) {
            errors.push('Start time must be a valid date in YYYY-MM-DD HH:MM:SS format');
        }
    }

    if (!isUpdate || data.end_time !== undefined) {
        if (!data.end_time || String(data.end_time).trim() === '') {
            errors.push('End time is required');
        } else if (!endValid) {
            errors.push('End time must be a valid date in YYYY-MM-DD HH:MM:SS format');
        }
    }

    if (startValid && endValid) {
        const startMs = parseLocalDateTimeMs(String(data.start_time).trim());
        const endMs = parseLocalDateTimeMs(String(data.end_time).trim());
        if (endMs <= startMs) {
            errors.push('End time must be later than start time');
        }
    }

    if (!isUpdate || data.organizer_id !== undefined) {
        if (data.organizer_id === undefined || data.organizer_id === null || data.organizer_id === '') {
            errors.push('Organizer ID is required');
        } else if (!isPositiveInt(data.organizer_id)) {
            errors.push('Organizer ID must be a positive integer');
        }
    }

    if (!isUpdate || data.venue_id !== undefined) {
        if (data.venue_id === undefined || data.venue_id === null || data.venue_id === '') {
            errors.push('Venue ID is required');
        } else if (!isPositiveInt(data.venue_id)) {
            errors.push('Venue ID must be a positive integer');
        }
    }

    if (data.status !== undefined) {
        if (typeof data.status !== 'string' || !EVENT_STATUSES.includes(data.status.trim())) {
            errors.push(`Status must be one of: ${EVENT_STATUSES.join(', ')}`);
        }
    }

    if (data.description !== undefined && data.description !== null) {
        if (typeof data.description !== 'string') {
            errors.push('Description must be a string');
        } else if (data.description.length > 65535) {
            errors.push('Description is too long');
        }
    }

    return errors;
}

const getEvents = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const pool = getPool();
    const [rows] = await pool.execute(`${EVENT_SELECT} ORDER BY e.start_time DESC`);

    return res.status(200).json({
        success: true,
        message: 'Events retrieved successfully',
        data: rows
    });
});

const getEventById = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'event ID', res);
    if (!id) return;

    const pool = getPool();
    const [rows] = await pool.execute(`${EVENT_SELECT} WHERE e.event_id = ?`, [id]);

    if (rows.length === 0) {
        return res.status(404).json({
            success: false,
            message: 'Event not found',
            error: 'Not found'
        });
    }

    return res.status(200).json({
        success: true,
        message: 'Event retrieved successfully',
        data: rows[0]
    });
});

const createEvent = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;
    if (!ensureObjectBody(req, res)) return;

    const errors = validateEvent(req.body);
    if (errors.length > 0) {
        return sendValidationError(res, errors);
    }

    const { title, description, start_time, end_time, organizer_id, venue_id, status } = req.body;
    const cleanDescription = typeof description === 'string' && description.trim() !== '' ? description.trim() : null;

    try {
        const pool = getPool();
        const [result] = await pool.execute(`
            INSERT INTO events (title, description, start_time, end_time, organizer_id, venue_id, status)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [
            title.trim(),
            cleanDescription,
            start_time.trim(),
            end_time.trim(),
            Number(String(organizer_id).trim()),
            Number(String(venue_id).trim()),
            status ? status.trim() : 'planned'
        ]);

        const [rows] = await pool.execute(`${EVENT_SELECT} WHERE e.event_id = ?`, [result.insertId]);

        return res.status(201).json({
            success: true,
            message: 'Event created successfully',
            data: rows[0]
        });
    } catch (err) {
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                success: false,
                message: 'Invalid organizer ID or venue ID',
                error: 'Foreign key constraint violation'
            });
        }
        throw err;
    }
});

const updateEvent = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'event ID', res);
    if (!id) return;
    if (!ensureObjectBody(req, res)) return;

    const errors = validateEvent(req.body, true);
    if (errors.length > 0) {
        return sendValidationError(res, errors);
    }

    const allowedFields = ['title', 'description', 'start_time', 'end_time', 'status', 'organizer_id', 'venue_id'];
    const updates = [];
    const values = [];

    for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
            updates.push(`${field} = ?`);
            if (field === 'description') {
                const raw = req.body[field];
                values.push(typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : null);
            } else if (field === 'organizer_id' || field === 'venue_id') {
                values.push(Number(String(req.body[field]).trim()));
            } else {
                values.push(String(req.body[field]).trim());
            }
        }
    }

    if (updates.length === 0) {
        return sendValidationError(res, ['No valid fields to update']);
    }

    try {
        const pool = getPool();

        // When only start_time or end_time is updated, compare against the stored counterpart
        if ((req.body.start_time !== undefined) !== (req.body.end_time !== undefined)) {
            const [existing] = await pool.execute(
                'SELECT start_time, end_time FROM events WHERE event_id = ?',
                [id]
            );
            if (existing.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Event not found',
                    error: 'Not found'
                });
            }
            const effectiveStart = req.body.start_time !== undefined
                ? req.body.start_time.trim()
                : toDateTimeString(existing[0].start_time);
            const effectiveEnd = req.body.end_time !== undefined
                ? req.body.end_time.trim()
                : toDateTimeString(existing[0].end_time);

            if (parseLocalDateTimeMs(effectiveEnd) <= parseLocalDateTimeMs(effectiveStart)) {
                return sendValidationError(res, ['End time must be later than start time']);
            }
        }

        values.push(id);
        const [result] = await pool.execute(`
            UPDATE events SET ${updates.join(', ')} WHERE event_id = ?
        `, values);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Event not found',
                error: 'Not found'
            });
        }

        const [rows] = await pool.execute(`${EVENT_SELECT} WHERE e.event_id = ?`, [id]);

        return res.status(200).json({
            success: true,
            message: 'Event updated successfully',
            data: rows[0]
        });
    } catch (err) {
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                success: false,
                message: 'Invalid organizer ID or venue ID',
                error: 'Foreign key constraint violation'
            });
        }
        throw err;
    }
});

const deleteEvent = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'event ID', res);
    if (!id) return;

    try {
        const pool = getPool();
        const [result] = await pool.execute('DELETE FROM events WHERE event_id = ?', [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Event not found',
                error: 'Not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Event deleted successfully',
            data: { event_id: id }
        });
    } catch (err) {
        if (err.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                success: false,
                message: 'Cannot delete event. Event has associated tickets, registrations, or other records.',
                error: 'Foreign key constraint'
            });
        }
        throw err;
    }
});

module.exports = {
    getEvents,
    getEventById,
    createEvent,
    updateEvent,
    deleteEvent
};
