const { getPool, ensureDbOrRespond } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');
const { ensureObjectBody, isPositiveInt, parseIdParam, sendValidationError } = require('../utils/validators');

const OPTIONAL_STRING_LIMITS = {
    address: { max: 200, label: 'Address' },
    city: { max: 80, label: 'City' },
    state: { max: 80, label: 'State' },
    country: { max: 80, label: 'Country' },
    postal_code: { max: 20, label: 'Postal code' }
};

function validateVenue(data, isUpdate = false) {
    const errors = [];

    if (!isUpdate || data.name !== undefined) {
        if (typeof data.name !== 'string' || data.name.trim() === '') {
            errors.push('Venue name is required');
        } else if (data.name.trim().length > 120) {
            errors.push('Venue name cannot exceed 120 characters');
        }
    }

    if (!isUpdate || data.capacity !== undefined) {
        if (data.capacity === undefined || data.capacity === null || data.capacity === '') {
            errors.push('Capacity is required');
        } else if (!isPositiveInt(data.capacity)) {
            errors.push('Capacity must be a positive integer');
        }
    }

    for (const [field, meta] of Object.entries(OPTIONAL_STRING_LIMITS)) {
        if (data[field] !== undefined && data[field] !== null) {
            if (typeof data[field] !== 'string') {
                errors.push(`${meta.label} must be a string`);
            } else if (data[field].trim().length > meta.max) {
                errors.push(`${meta.label} cannot exceed ${meta.max} characters`);
            }
        }
    }

    return errors;
}

const getVenues = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const pool = getPool();
    const [rows] = await pool.execute(`
        SELECT venue_id, name, address, capacity, city, state, country, postal_code
        FROM venues
        ORDER BY venue_id
    `);

    return res.status(200).json({
        success: true,
        message: 'Venues retrieved successfully',
        data: rows
    });
});

const getVenueById = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'venue ID', res);
    if (!id) return;

    const pool = getPool();
    const [rows] = await pool.execute(`
        SELECT venue_id, name, address, capacity, city, state, country, postal_code
        FROM venues
        WHERE venue_id = ?
    `, [id]);

    if (rows.length === 0) {
        return res.status(404).json({
            success: false,
            message: 'Venue not found',
            error: 'Not found'
        });
    }

    return res.status(200).json({
        success: true,
        message: 'Venue retrieved successfully',
        data: rows[0]
    });
});

const createVenue = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;
    if (!ensureObjectBody(req, res)) return;

    const errors = validateVenue(req.body);
    if (errors.length > 0) {
        return sendValidationError(res, errors);
    }

    const { name, address, capacity, city, state, country, postal_code } = req.body;
    const cleanOpt = (v) => (typeof v === 'string' && v.trim() !== '' ? v.trim() : null);

    try {
        const pool = getPool();
        const [result] = await pool.execute(`
            INSERT INTO venues (name, address, capacity, city, state, country, postal_code)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [
            name.trim(),
            cleanOpt(address),
            Number(String(capacity).trim()),
            cleanOpt(city),
            cleanOpt(state),
            cleanOpt(country),
            cleanOpt(postal_code)
        ]);

        const [rows] = await pool.execute(`
            SELECT venue_id, name, address, capacity, city, state, country, postal_code
            FROM venues
            WHERE venue_id = ?
        `, [result.insertId]);

        return res.status(201).json({
            success: true,
            message: 'Venue created successfully',
            data: rows[0]
        });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Venue name already exists',
                error: 'Duplicate entry'
            });
        }
        throw err;
    }
});

const updateVenue = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'venue ID', res);
    if (!id) return;
    if (!ensureObjectBody(req, res)) return;

    const errors = validateVenue(req.body, true);
    if (errors.length > 0) {
        return sendValidationError(res, errors);
    }

    const allowedFields = ['name', 'address', 'capacity', 'city', 'state', 'country', 'postal_code'];
    const updates = [];
    const values = [];

    for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
            updates.push(`${field} = ?`);
            if (field === 'name') {
                values.push(req.body[field].trim());
            } else if (field === 'capacity') {
                values.push(Number(String(req.body[field]).trim()));
            } else {
                const raw = req.body[field];
                values.push(typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : null);
            }
        }
    }

    if (updates.length === 0) {
        return sendValidationError(res, ['No valid fields to update']);
    }

    values.push(id);

    try {
        const pool = getPool();
        const [result] = await pool.execute(`
            UPDATE venues SET ${updates.join(', ')} WHERE venue_id = ?
        `, values);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Venue not found',
                error: 'Not found'
            });
        }

        const [rows] = await pool.execute(`
            SELECT venue_id, name, address, capacity, city, state, country, postal_code
            FROM venues
            WHERE venue_id = ?
        `, [id]);

        return res.status(200).json({
            success: true,
            message: 'Venue updated successfully',
            data: rows[0]
        });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Venue name already exists',
                error: 'Duplicate entry'
            });
        }
        throw err;
    }
});

const deleteVenue = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'venue ID', res);
    if (!id) return;

    try {
        const pool = getPool();
        const [result] = await pool.execute('DELETE FROM venues WHERE venue_id = ?', [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Venue not found',
                error: 'Not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Venue deleted successfully',
            data: { venue_id: id }
        });
    } catch (err) {
        if (err.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                success: false,
                message: 'Cannot delete venue. Venue is referenced by existing events.',
                error: 'Foreign key constraint conflict'
            });
        }
        throw err;
    }
});

module.exports = {
    getVenues,
    getVenueById,
    createVenue,
    updateVenue,
    deleteVenue
};
