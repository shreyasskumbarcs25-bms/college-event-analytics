const { getPool, getDbStatus } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');

function validateTicket(data, isUpdate = false) {
    const errors = [];

    if (!isUpdate || data.event_id !== undefined) {
        if (data.event_id === undefined || data.event_id === null || data.event_id === '') {
            errors.push('Event ID is required');
        } else if (!Number.isInteger(Number(data.event_id)) || Number(data.event_id) <= 0) {
            errors.push('Event ID must be a positive integer');
        }
    }

    if (!isUpdate || data.name !== undefined) {
        if (!data.name || String(data.name).trim() === '') {
            errors.push('Ticket name is required');
        } else if (String(data.name).trim().length > 60) {
            errors.push('Ticket name cannot exceed 60 characters');
        }
    }

    if (!isUpdate || data.price !== undefined) {
        if (data.price === undefined || data.price === null || data.price === '') {
            errors.push('Price is required');
        } else {
            const price = Number(data.price);
            if (isNaN(price) || price < 0) {
                errors.push('Price cannot be negative');
            }
        }
    }

    if (!isUpdate || data.quantity_available !== undefined) {
        if (data.quantity_available === undefined || data.quantity_available === null || data.quantity_available === '') {
            errors.push('Quantity available is required');
        } else {
            const qty = Number(data.quantity_available);
            if (!Number.isInteger(qty) || qty < 0) {
                errors.push('Quantity cannot be negative');
            }
        }
    }

    if (data.sale_start !== undefined && data.sale_start !== null && data.sale_start !== '') {
        if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(data.sale_start)) {
            errors.push('Sale start must be in YYYY-MM-DD HH:MM:SS format');
        }
    }

    if (data.sale_end !== undefined && data.sale_end !== null && data.sale_end !== '') {
        if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(data.sale_end)) {
            errors.push('Sale end must be in YYYY-MM-DD HH:MM:SS format');
        }
    }

    if (data.sale_start && data.sale_end) {
        const start = new Date(data.sale_start);
        const end = new Date(data.sale_end);
        if (end < start) {
            errors.push('Sale end must not be earlier than sale start');
        }
    }

    return errors;
}

const getTickets = asyncHandler(async (req, res) => {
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
                t.ticket_id,
                t.event_id,
                t.name,
                t.price,
                t.quantity_available,
                t.sale_start,
                t.sale_end,
                e.title AS event_title
            FROM tickets t
            LEFT JOIN events e ON t.event_id = e.event_id
            ORDER BY t.ticket_id
        `);

        return res.status(200).json({
            success: true,
            message: 'Tickets retrieved successfully',
            data: rows
        });
    } catch (err) {
        throw err;
    }
});

const getTicketById = asyncHandler(async (req, res) => {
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
            message: 'Invalid ticket ID',
            error: 'Validation error'
        });
    }

    try {
        const pool = getPool();
        const [rows] = await pool.execute(`
            SELECT 
                t.ticket_id,
                t.event_id,
                t.name,
                t.price,
                t.quantity_available,
                t.sale_start,
                t.sale_end,
                e.title AS event_title
            FROM tickets t
            LEFT JOIN events e ON t.event_id = e.event_id
            WHERE t.ticket_id = ?
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Ticket not found',
                error: 'Not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Ticket retrieved successfully',
            data: rows[0]
        });
    } catch (err) {
        throw err;
    }
});

const getTicketsByEvent = asyncHandler(async (req, res) => {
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
                t.ticket_id,
                t.event_id,
                t.name,
                t.price,
                t.quantity_available,
                t.sale_start,
                t.sale_end
            FROM tickets t
            WHERE t.event_id = ?
            ORDER BY t.ticket_id
        `, [eventId]);

        return res.status(200).json({
            success: true,
            message: 'Tickets for event retrieved successfully',
            data: rows
        });
    } catch (err) {
        throw err;
    }
});

const createTicket = asyncHandler(async (req, res) => {
    const dbStatus = getDbStatus();
    if (!dbStatus.available) {
        return res.status(503).json({
            success: false,
            message: 'Database connection unavailable',
            error: 'Service temporarily unavailable'
        });
    }

    const errors = validateTicket(req.body);
    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            error: errors.join(', ')
        });
    }

    const { event_id, name, price, quantity_available, sale_start, sale_end } = req.body;

    try {
        const pool = getPool();
        const [result] = await pool.execute(`
            INSERT INTO tickets (event_id, name, price, quantity_available, sale_start, sale_end)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [
            event_id,
            name.trim(),
            price,
            quantity_available,
            sale_start || null,
            sale_end || null
        ]);

        const [rows] = await pool.execute(`
            SELECT 
                t.ticket_id,
                t.event_id,
                t.name,
                t.price,
                t.quantity_available,
                t.sale_start,
                t.sale_end,
                e.title AS event_title
            FROM tickets t
            LEFT JOIN events e ON t.event_id = e.event_id
            WHERE t.ticket_id = ?
        `, [result.insertId]);

        return res.status(201).json({
            success: true,
            message: 'Ticket created successfully',
            data: rows[0]
        });
    } catch (err) {
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                success: false,
                message: 'Invalid event ID',
                error: 'Foreign key constraint violation'
            });
        }
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Ticket name already exists for this event',
                error: 'Duplicate entry'
            });
        }
        throw err;
    }
});

module.exports = {
    getTickets,
    getTicketById,
    getTicketsByEvent,
    createTicket
};