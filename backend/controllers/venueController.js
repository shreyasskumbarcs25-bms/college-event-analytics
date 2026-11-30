const { getPool, getDbStatus } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');

function validateVenue(data, isUpdate = false) {
    const errors = [];

    if (!isUpdate || data.name !== undefined) {
        if (!data.name || String(data.name).trim() === '') {
            errors.push('Venue name is required');
        } else if (String(data.name).trim().length > 120) {
            errors.push('Venue name cannot exceed 120 characters');
        }
    }

    if (!isUpdate || data.capacity !== undefined) {
        if (data.capacity === undefined || data.capacity === null || data.capacity === '') {
            errors.push('Capacity is required');
        } else {
            const cap = Number(data.capacity);
            if (!Number.isInteger(cap) || cap <= 0) {
                errors.push('Capacity must be a positive integer');
            }
        }
    }

    if (data.address !== undefined && data.address !== null && String(data.address).trim().length > 200) {
        errors.push('Address cannot exceed 200 characters');
    }

    if (data.city !== undefined && data.city !== null && String(data.city).trim().length > 80) {
        errors.push('City cannot exceed 80 characters');
    }

    if (data.state !== undefined && data.state !== null && String(data.state).trim().length > 80) {
        errors.push('State cannot exceed 80 characters');
    }

    if (data.country !== undefined && data.country !== null && String(data.country).trim().length > 80) {
        errors.push('Country cannot exceed 80 characters');
    }

    if (data.postal_code !== undefined && data.postal_code !== null && String(data.postal_code).trim().length > 20) {
        errors.push('Postal code cannot exceed 20 characters');
    }

    return errors;
}

const getVenues = asyncHandler(async (req, res) => {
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
            SELECT venue_id, name, address, capacity, city, state, country, postal_code
            FROM venues
            ORDER BY venue_id
        `);

        return res.status(200).json({
            success: true,
            message: 'Venues retrieved successfully',
            data: rows
        });
    } catch (err) {
        throw err;
    }
});

const getVenueById = asyncHandler(async (req, res) => {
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
            message: 'Invalid venue ID',
            error: 'Validation error'
        });
    }

    try {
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
    } catch (err) {
        throw err;
    }
});

const createVenue = asyncHandler(async (req, res) => {
    const dbStatus = getDbStatus();
    if (!dbStatus.available) {
        return res.status(503).json({
            success: false,
            message: 'Database connection unavailable',
            error: 'Service temporarily unavailable'
        });
    }

    const errors = validateVenue(req.body);
    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            error: errors.join(', ')
        });
    }

    const { name, address, capacity, city, state, country, postal_code } = req.body;

    try {
        const pool = getPool();
        const [result] = await pool.execute(`
            INSERT INTO venues (name, address, capacity, city, state, country, postal_code)
            VALUES (?, ?, ?, ?, ?, ?, ?)
        `, [
            name.trim(),
            address ? address.trim() : null,
            capacity,
            city ? city.trim() : null,
            state ? state.trim() : null,
            country ? country.trim() : null,
            postal_code ? postal_code.trim() : null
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
            message: 'Invalid venue ID',
            error: 'Validation error'
        });
    }

    const errors = validateVenue(req.body, true);
    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            error: errors.join(', ')
        });
    }

    const allowedFields = ['name', 'address', 'capacity', 'city', 'state', 'country', 'postal_code'];
    const updates = [];
    const values = [];

    for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
            updates.push(`${field} = ?`);
            if (field === 'address' || field === 'city' || field === 'state' || field === 'country' || field === 'postal_code') {
                values.push(req.body[field] ? String(req.body[field]).trim() : null);
            } else if (field === 'name') {
                values.push(String(req.body[field]).trim());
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
            UPDATE venues SET ${updates.join(', ')} WHERE venue_id = ?
        `, values);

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

module.exports = {
    getVenues,
    getVenueById,
    createVenue,
    updateVenue
};