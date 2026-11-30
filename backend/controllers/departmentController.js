const { getPool, getDbStatus } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');

function validateDepartment(data, isUpdate = false) {
    const errors = [];

    if (!isUpdate || data.department_name !== undefined) {
        if (!data.department_name || String(data.department_name).trim() === '') {
            errors.push('Department name is required');
        } else if (String(data.department_name).trim().length > 100) {
            errors.push('Department name cannot exceed 100 characters');
        }
    }

    if (!isUpdate || data.department_code !== undefined) {
        if (!data.department_code || String(data.department_code).trim() === '') {
            errors.push('Department code is required');
        } else if (String(data.department_code).trim().length > 12) {
            errors.push('Department code cannot exceed 12 characters');
        }
    }

    return errors;
}

const getDepartments = asyncHandler(async (req, res) => {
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
            SELECT department_id, department_name, department_code
            FROM departments
            ORDER BY department_id
        `);

        return res.status(200).json({
            success: true,
            message: 'Departments retrieved successfully',
            data: rows
        });
    } catch (err) {
        throw err;
    }
});

const getDepartmentById = asyncHandler(async (req, res) => {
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
            message: 'Invalid department ID',
            error: 'Validation error'
        });
    }

    try {
        const pool = getPool();
        const [rows] = await pool.execute(`
            SELECT department_id, department_name, department_code
            FROM departments
            WHERE department_id = ?
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Department not found',
                error: 'Not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Department retrieved successfully',
            data: rows[0]
        });
    } catch (err) {
        throw err;
    }
});

const createDepartment = asyncHandler(async (req, res) => {
    const dbStatus = getDbStatus();
    if (!dbStatus.available) {
        return res.status(503).json({
            success: false,
            message: 'Database connection unavailable',
            error: 'Service temporarily unavailable'
        });
    }

    const errors = validateDepartment(req.body);
    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            error: errors.join(', ')
        });
    }

    const { department_name, department_code } = req.body;

    try {
        const pool = getPool();
        const [result] = await pool.execute(`
            INSERT INTO departments (department_name, department_code)
            VALUES (?, ?)
        `, [department_name.trim(), department_code.trim()]);

        const [rows] = await pool.execute(`
            SELECT department_id, department_name, department_code
            FROM departments
            WHERE department_id = ?
        `, [result.insertId]);

        return res.status(201).json({
            success: true,
            message: 'Department created successfully',
            data: rows[0]
        });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Department name or code already exists',
                error: 'Duplicate entry'
            });
        }
        throw err;
    }
});

module.exports = {
    getDepartments,
    getDepartmentById,
    createDepartment
};