const { getPool, ensureDbOrRespond } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');
const { ensureObjectBody, parseIdParam, sendValidationError } = require('../utils/validators');

function validateDepartment(data, isUpdate = false) {
    const errors = [];

    if (!isUpdate || data.department_name !== undefined) {
        if (typeof data.department_name !== 'string' || data.department_name.trim() === '') {
            errors.push('Department name is required');
        } else if (data.department_name.trim().length > 100) {
            errors.push('Department name cannot exceed 100 characters');
        }
    }

    if (!isUpdate || data.department_code !== undefined) {
        if (typeof data.department_code !== 'string' || data.department_code.trim() === '') {
            errors.push('Department code is required');
        } else if (data.department_code.trim().length > 12) {
            errors.push('Department code cannot exceed 12 characters');
        }
    }

    return errors;
}

const getDepartments = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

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
});

const getDepartmentById = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'department ID', res);
    if (!id) return;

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
});

const createDepartment = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;
    if (!ensureObjectBody(req, res)) return;

    const errors = validateDepartment(req.body);
    if (errors.length > 0) {
        return sendValidationError(res, errors);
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

const updateDepartment = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'department ID', res);
    if (!id) return;
    if (!ensureObjectBody(req, res)) return;

    const errors = validateDepartment(req.body, true);
    if (errors.length > 0) {
        return sendValidationError(res, errors);
    }

    const updates = [];
    const values = [];

    if (req.body.department_name !== undefined) {
        updates.push('department_name = ?');
        values.push(req.body.department_name.trim());
    }
    if (req.body.department_code !== undefined) {
        updates.push('department_code = ?');
        values.push(req.body.department_code.trim());
    }

    if (updates.length === 0) {
        return sendValidationError(res, ['No valid fields to update']);
    }

    values.push(id);

    try {
        const pool = getPool();
        const [result] = await pool.execute(
            `UPDATE departments SET ${updates.join(', ')} WHERE department_id = ?`,
            values
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Department not found',
                error: 'Not found'
            });
        }

        const [rows] = await pool.execute(`
            SELECT department_id, department_name, department_code
            FROM departments
            WHERE department_id = ?
        `, [id]);

        return res.status(200).json({
            success: true,
            message: 'Department updated successfully',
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

const deleteDepartment = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'department ID', res);
    if (!id) return;

    try {
        const pool = getPool();
        const [result] = await pool.execute('DELETE FROM departments WHERE department_id = ?', [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Department not found',
                error: 'Not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Department deleted successfully',
            data: { department_id: id }
        });
    } catch (err) {
        if (err.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                success: false,
                message: 'Cannot delete department. Department has enrolled students.',
                error: 'Foreign key constraint conflict'
            });
        }
        throw err;
    }
});

module.exports = {
    getDepartments,
    getDepartmentById,
    createDepartment,
    updateDepartment,
    deleteDepartment
};
