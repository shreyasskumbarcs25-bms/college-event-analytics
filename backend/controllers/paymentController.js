const { getPool, ensureDbOrRespond } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');
const {
    PAYMENT_METHODS,
    PAYMENT_STATUSES,
    ensureObjectBody,
    isPositiveInt,
    isNonNegativeNumber,
    isValidDateTime,
    formatLocalDateTime,
    parseIdParam,
    sendValidationError
} = require('../utils/validators');

const PAYMENT_SELECT = `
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
`;

function validatePayment(data, isUpdate = false) {
    const errors = [];

    if (!isUpdate) {
        if (data.registration_id === undefined || data.registration_id === null || data.registration_id === '') {
            errors.push('Registration ID is required');
        } else if (!isPositiveInt(data.registration_id)) {
            errors.push('Registration ID must be a positive integer');
        }
    }

    if (!isUpdate || data.amount !== undefined) {
        if (data.amount === undefined || data.amount === null || data.amount === '') {
            errors.push('Amount is required');
        } else if (!isNonNegativeNumber(data.amount)) {
            errors.push('Amount must be a non-negative number');
        }
    }

    if (data.payment_method !== undefined && data.payment_method !== null && String(data.payment_method).trim() !== '') {
        if (typeof data.payment_method !== 'string' || !PAYMENT_METHODS.includes(data.payment_method.trim())) {
            errors.push(`Payment method must be one of: ${PAYMENT_METHODS.join(', ')}`);
        }
    }

    if (data.payment_time !== undefined && data.payment_time !== null && String(data.payment_time).trim() !== '') {
        if (!isValidDateTime(String(data.payment_time).trim())) {
            errors.push('Payment time must be a valid date in YYYY-MM-DD HH:MM:SS format');
        }
    }

    if (data.status !== undefined && data.status !== null && String(data.status).trim() !== '') {
        if (typeof data.status !== 'string' || !PAYMENT_STATUSES.includes(data.status.trim())) {
            errors.push(`Status must be one of: ${PAYMENT_STATUSES.join(', ')}`);
        }
    }

    if (data.transaction_reference !== undefined && data.transaction_reference !== null) {
        if (typeof data.transaction_reference !== 'string') {
            errors.push('Transaction reference must be a string');
        } else if (data.transaction_reference.trim().length > 100) {
            errors.push('Transaction reference cannot exceed 100 characters');
        }
    }

    return errors;
}

const getPayments = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const pool = getPool();
    const [rows] = await pool.execute(`${PAYMENT_SELECT} ORDER BY p.payment_time DESC`);

    return res.status(200).json({
        success: true,
        message: 'Payments retrieved successfully',
        data: rows
    });
});

const getPaymentById = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'payment ID', res);
    if (!id) return;

    const pool = getPool();
    const [rows] = await pool.execute(`${PAYMENT_SELECT} WHERE p.payment_id = ?`, [id]);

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
});

const getPaymentByRegistration = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const registrationId = parseIdParam(req.params.registrationId, 'registration ID', res);
    if (!registrationId) return;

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
});

const createPayment = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;
    if (!ensureObjectBody(req, res)) return;

    const errors = validatePayment(req.body);
    if (errors.length > 0) {
        return sendValidationError(res, errors);
    }

    const registrationId = Number(String(req.body.registration_id).trim());
    const amount = Number(String(req.body.amount).trim());
    const paymentMethod = req.body.payment_method && String(req.body.payment_method).trim() !== ''
        ? String(req.body.payment_method).trim()
        : 'card';
    const paymentTime = req.body.payment_time && String(req.body.payment_time).trim() !== ''
        ? String(req.body.payment_time).trim()
        : formatLocalDateTime(new Date());
    const status = req.body.status && String(req.body.status).trim() !== ''
        ? String(req.body.status).trim()
        : 'completed';
    const txRef = req.body.transaction_reference && String(req.body.transaction_reference).trim() !== ''
        ? String(req.body.transaction_reference).trim()
        : null;

    try {
        const pool = getPool();
        const [result] = await pool.execute(`
            INSERT INTO payments (registration_id, amount, payment_method, payment_time, status, transaction_reference)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [registrationId, amount, paymentMethod, paymentTime, status, txRef]);

        const [rows] = await pool.execute(`${PAYMENT_SELECT} WHERE p.payment_id = ?`, [result.insertId]);

        return res.status(201).json({
            success: true,
            message: 'Payment recorded successfully',
            data: rows[0]
        });
    } catch (err) {
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                success: false,
                message: 'Invalid registration ID',
                error: 'Foreign key constraint violation'
            });
        }
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Payment already exists for this registration or duplicate transaction reference',
                error: 'Duplicate entry'
            });
        }
        throw err;
    }
});

const updatePayment = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'payment ID', res);
    if (!id) return;
    if (!ensureObjectBody(req, res)) return;

    const errors = validatePayment(req.body, true);
    if (errors.length > 0) {
        return sendValidationError(res, errors);
    }

    const allowedFields = ['amount', 'payment_method', 'payment_time', 'status', 'transaction_reference'];
    const updates = [];
    const values = [];

    for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
            updates.push(`${field} = ?`);
            if (field === 'amount') {
                values.push(Number(String(req.body[field]).trim()));
            } else {
                const raw = req.body[field];
                values.push(raw !== null && String(raw).trim() !== '' ? String(raw).trim() : null);
            }
        }
    }

    if (updates.length === 0) {
        return sendValidationError(res, ['No valid fields to update']);
    }

    values.push(id);

    try {
        const pool = getPool();
        const [result] = await pool.execute(
            `UPDATE payments SET ${updates.join(', ')} WHERE payment_id = ?`,
            values
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Payment not found',
                error: 'Not found'
            });
        }

        const [rows] = await pool.execute(`${PAYMENT_SELECT} WHERE p.payment_id = ?`, [id]);

        return res.status(200).json({
            success: true,
            message: 'Payment updated successfully',
            data: rows[0]
        });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Transaction reference already exists',
                error: 'Duplicate entry'
            });
        }
        throw err;
    }
});

const deletePayment = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'payment ID', res);
    if (!id) return;

    const pool = getPool();
    const [result] = await pool.execute('DELETE FROM payments WHERE payment_id = ?', [id]);

    if (result.affectedRows === 0) {
        return res.status(404).json({
            success: false,
            message: 'Payment not found',
            error: 'Not found'
        });
    }

    return res.status(200).json({
        success: true,
        message: 'Payment deleted successfully',
        data: { payment_id: id }
    });
});

module.exports = {
    getPayments,
    getPaymentById,
    getPaymentByRegistration,
    createPayment,
    updatePayment,
    deletePayment
};
