const { getPool, getDbStatus } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');

function validateEvent(data, isUpdate = false) {
    const errors = [];

    if (!isUpdate || data.title !== undefined) {
        if (!data.title || String(data.title).trim() === '') {
            errors.push('Event title is required');
        } else if (String(data.title).trim().length > 150) {
            errors.push('Event title cannot exceed 150 characters');
        }
    }

    if (!isUpdate || data.start_time !== undefined) {
        if (!data.start_time || String(data.start_time).trim() === '') {
            errors.push('Start time is required');
        } else if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(data.start_time)) {
            errors.push('Start time must be in YYYY-MM-DD HH:MM:SS format');
        }
    }

    if (!isUpdate || data.end_time !== undefined) {
        if (!data.end_time || String(data.end_time).trim() === '') {
            errors.push('End time is required');
        } else if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(data.end_time)) {
            errors.push('End time must be in YYYY-MM-DD HH:MM:SS format');
        }
    }

    if (data.start_time && data.end_time) {
        const start = new Date(data.start_time);
        const end = new Date(data.end_time);
        if (end <= start) {
            errors.push('End time must be later than start time');
        }
    }

    if (!isUpdate || data.organizer_id !== undefined) {
        if (data.organizer_id === undefined || data.organizer_id === null || data.organizer_id === '') {
            errors.push('Organizer ID is required');
        } else if (!Number.isInteger(Number(data.organizer_id)) || Number(data.organizer_id) <= 0) {
            errors.push('Organizer ID must be a positive integer');
        }
    }

    if (!isUpdate || data.venue_id !== undefined) {
        if (data.venue_id === undefined || data.venue_id === null || data.venue_id === '') {
            errors.push('Venue ID is required');
        } else if (!Number.isInteger(Number(data.venue_id)) || Number(data.venue_id) <= 0) {
            errors.push('Venue ID must be a positive integer');
        }
    }

    if (data.status !== undefined && data.status !== null) {
        if (String(data.status).length > 30) {
            errors.push('Status cannot exceed 30 characters');
        }
    }

    if (data.description !== undefined && data.description !== null && String(data.description).length > 65535) {
        errors.push('Description is too long');
    }

    return errors;
}

const getEvents = asyncHandler(async (req, res) => {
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
                v.city AS venue_city,
                v.capacity AS venue_capacity
            FROM events e
            LEFT JOIN students s ON e.organizer_id = s.student_id
            LEFT JOIN venues v ON e.venue_id = v.venue_id
            ORDER BY e.start_time DESC
        `);

        return res.status(200).json({
            success: true,
            message: 'Events retrieved successfully',
            data: rows
        });
    } catch (err) {
        throw err;
    }
});

const getEventById = asyncHandler(async (req, res) => {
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
            message: 'Invalid event ID',
            error: 'Validation error'
        });
    }

    try {
        const pool = getPool();
        const [rows] = await pool.execute(`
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
            WHERE e.event_id = ?
        `, [id]);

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
    } catch (err) {
        throw err;
    }
});

const createEvent = asyncHandler(async (req, res) => {
    const dbStatus = getDbStatus();
    if (!dbStatus.available) {
        return res.status(503).json({
            success: false,
            message: 'Database connection unavailable',
            error: 'Service temporarily unavailable'
        });
    }

    const errors = validateEvent(req.body);
    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            error: errors.join(', ')
        });
    }

    const { title, description, start_time, end_time, organizer_id, venue_id, status } = req.body;

    try {
        const pool = getPool();
        const [result] = await pool.execute(`
            INSERT INTO events (title, description, start_time, end_time, organizer_id, venue_id, status)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [
            title.trim(),
            description ? description.trim() : null,
            start_time,
            end_time,
            organizer_id,
            venue_id,
            status || 'planned'
        ]);

        const [rows] = await pool.execute(`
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
                v.name AS venue_name
            FROM events e
            LEFT JOIN students s ON e.organizer_id = s.student_id
            LEFT JOIN venues v ON e.venue_id = v.venue_id
            WHERE e.event_id = ?
        `, [result.insertId]);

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
            message: 'Invalid event ID',
            error: 'Validation error'
        });
    }

    const errors = validateEvent(req.body, true);
    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            error: errors.join(', ')
        });
    }

    const allowedFields = ['title', 'description', 'start_time', 'end_time', 'status', 'organizer_id', 'venue_id'];
    const updates = [];
    const values = [];

    for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
            updates.push(`${field} = ?`);
            if (field === 'title' || field === 'description' || field === 'status') {
                values.push(req.body[field] ? String(req.body[field]).trim() : null);
            } else {
                values.push(req.body[field]);
            }
        }
    }

    if (updates.length === 0) {
        return res.status(400).json({
            success: false,
            message: 'No valid fields to update',
            error: 'Validation error'
        });
    }

    values.push(id);

    try {
        const pool = getPool();
        await pool.execute(`
            UPDATE events SET ${updates.join(', ')} WHERE event_id = ?
        `, values);

        const [rows] = await pool.execute(`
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
                v.name AS venue_name
            FROM events e
            LEFT JOIN students s ON e.organizer_id = s.student_id
            LEFT JOIN venues v ON e.venue_id = v.venue_id
            WHERE e.event_id = ?
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Event not found',
                error: 'Not found'
            });
        }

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
            message: 'Invalid event ID',
            error: 'Validation error'
        });
    }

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
            data: { event_id: Number(id) }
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