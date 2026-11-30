const { getPool, ensureDbOrRespond } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');
const {
    ensureObjectBody,
    isPositiveInt,
    isNonNegativeInt,
    isNonNegativeNumber,
    isValidDateTime,
    parseLocalDateTimeMs,
    formatLocalDateTime,
    parseIdParam,
    sendValidationError
} = require('../utils/validators');

const TICKET_SELECT = `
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
`;

function toDateTimeOrNull(val) {
    if (val === null || val === undefined || val === '') return null;
    if (val instanceof Date) return formatLocalDateTime(val);
    return String(val).trim();
}

function validateTicket(data, isUpdate = false) {
    const errors = [];

    if (!isUpdate || data.event_id !== undefined) {
        if (data.event_id === undefined || data.event_id === null || data.event_id === '') {
            errors.push('Event ID is required');
        } else if (!isPositiveInt(data.event_id)) {
            errors.push('Event ID must be a positive integer');
        }
    }

    if (!isUpdate || data.name !== undefined) {
        if (typeof data.name !== 'string' || data.name.trim() === '') {
            errors.push('Ticket name is required');
        } else if (data.name.trim().length > 60) {
            errors.push('Ticket name cannot exceed 60 characters');
        }
    }

    if (!isUpdate || data.price !== undefined) {
        if (data.price === undefined || data.price === null || data.price === '') {
            errors.push('Price is required');
        } else if (!isNonNegativeNumber(data.price)) {
            errors.push('Price must be a non-negative number');
        }
    }

    if (!isUpdate || data.quantity_available !== undefined) {
        if (data.quantity_available === undefined || data.quantity_available === null || data.quantity_available === '') {
            errors.push('Quantity available is required');
        } else if (!isNonNegativeInt(data.quantity_available)) {
            errors.push('Quantity must be a non-negative integer');
        }
    }

    const hasStart = data.sale_start !== undefined && data.sale_start !== null && String(data.sale_start).trim() !== '';
    const hasEnd = data.sale_end !== undefined && data.sale_end !== null && String(data.sale_end).trim() !== '';
    const startValid = hasStart && isValidDateTime(String(data.sale_start).trim());
    const endValid = hasEnd && isValidDateTime(String(data.sale_end).trim());

    if (hasStart && !startValid) {
        errors.push('Sale start must be a valid date in YYYY-MM-DD HH:MM:SS format');
    }
    if (hasEnd && !endValid) {
        errors.push('Sale end must be a valid date in YYYY-MM-DD HH:MM:SS format');
    }

    if (startValid && endValid) {
        if (parseLocalDateTimeMs(String(data.sale_end).trim()) < parseLocalDateTimeMs(String(data.sale_start).trim())) {
            errors.push('Sale end must not be earlier than sale start');
        }
    }

    return errors;
}

const getTickets = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const pool = getPool();
    const [rows] = await pool.execute(`${TICKET_SELECT} ORDER BY t.ticket_id`);

    return res.status(200).json({
        success: true,
        message: 'Tickets retrieved successfully',
        data: rows
    });
});

const getTicketById = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'ticket ID', res);
    if (!id) return;

    const pool = getPool();
    const [rows] = await pool.execute(`${TICKET_SELECT} WHERE t.ticket_id = ?`, [id]);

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
});

const getTicketsByEvent = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const eventId = parseIdParam(req.params.eventId, 'event ID', res);
    if (!eventId) return;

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
});

const createTicket = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;
    if (!ensureObjectBody(req, res)) return;

    const errors = validateTicket(req.body);
    if (errors.length > 0) {
        return sendValidationError(res, errors);
    }

    const { event_id, name, price, quantity_available, sale_start, sale_end } = req.body;

    try {
        const pool = getPool();
        const [result] = await pool.execute(`
            INSERT INTO tickets (event_id, name, price, quantity_available, sale_start, sale_end)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [
            Number(String(event_id).trim()),
            name.trim(),
            Number(String(price).trim()),
            Number(String(quantity_available).trim()),
            sale_start && String(sale_start).trim() !== '' ? String(sale_start).trim() : null,
            sale_end && String(sale_end).trim() !== '' ? String(sale_end).trim() : null
        ]);

        const [rows] = await pool.execute(`${TICKET_SELECT} WHERE t.ticket_id = ?`, [result.insertId]);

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

const updateTicket = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'ticket ID', res);
    if (!id) return;
    if (!ensureObjectBody(req, res)) return;

    const errors = validateTicket(req.body, true);
    if (errors.length > 0) {
        return sendValidationError(res, errors);
    }

    const allowedFields = ['event_id', 'name', 'price', 'quantity_available', 'sale_start', 'sale_end'];
    const updates = [];
    const values = [];

    for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
            updates.push(`${field} = ?`);
            if (field === 'event_id' || field === 'quantity_available' || field === 'price') {
                values.push(Number(String(req.body[field]).trim()));
            } else if (field === 'name') {
                values.push(req.body[field].trim());
            } else {
                const raw = req.body[field];
                values.push(raw !== null && String(raw).trim() !== '' ? String(raw).trim() : null);
            }
        }
    }

    if (updates.length === 0) {
        return sendValidationError(res, ['No valid fields to update']);
    }

    try {
        const pool = getPool();

        if (req.body.sale_start !== undefined || req.body.sale_end !== undefined) {
            const [existing] = await pool.execute(
                'SELECT sale_start, sale_end FROM tickets WHERE ticket_id = ?',
                [id]
            );
            if (existing.length === 0) {
                return res.status(404).json({
                    success: false,
                    message: 'Ticket not found',
                    error: 'Not found'
                });
            }
            const effectiveStart = req.body.sale_start !== undefined
                ? toDateTimeOrNull(req.body.sale_start)
                : toDateTimeOrNull(existing[0].sale_start);
            const effectiveEnd = req.body.sale_end !== undefined
                ? toDateTimeOrNull(req.body.sale_end)
                : toDateTimeOrNull(existing[0].sale_end);

            if (effectiveStart && effectiveEnd && parseLocalDateTimeMs(effectiveEnd) < parseLocalDateTimeMs(effectiveStart)) {
                return sendValidationError(res, ['Sale end must not be earlier than sale start']);
            }
        }

        values.push(id);
        const [result] = await pool.execute(
            `UPDATE tickets SET ${updates.join(', ')} WHERE ticket_id = ?`,
            values
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Ticket not found',
                error: 'Not found'
            });
        }

        const [rows] = await pool.execute(`${TICKET_SELECT} WHERE t.ticket_id = ?`, [id]);

        return res.status(200).json({
            success: true,
            message: 'Ticket updated successfully',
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

const deleteTicket = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'ticket ID', res);
    if (!id) return;

    try {
        const pool = getPool();
        const [result] = await pool.execute('DELETE FROM tickets WHERE ticket_id = ?', [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Ticket not found',
                error: 'Not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Ticket deleted successfully',
            data: { ticket_id: id }
        });
    } catch (err) {
        if (err.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                success: false,
                message: 'Cannot delete ticket. Existing registrations reference this ticket.',
                error: 'Foreign key constraint conflict'
            });
        }
        throw err;
    }
});

module.exports = {
    getTickets,
    getTicketById,
    getTicketsByEvent,
    createTicket,
    updateTicket,
    deleteTicket
};
