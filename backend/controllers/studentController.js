const { getPool, getDbStatus } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');

function validateStudent(data, isUpdate = false) {
    const errors = [];

    if (!isUpdate || data.first_name !== undefined) {
        if (!data.first_name || String(data.first_name).trim() === '') {
            errors.push('First name is required');
        }
    }

    if (!isUpdate || data.last_name !== undefined) {
        if (!data.last_name || String(data.last_name).trim() === '') {
            errors.push('Last name is required');
        }
    }

    if (!isUpdate || data.email !== undefined) {
        if (!data.email || String(data.email).trim() === '') {
            errors.push('Email is required');
        } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email)) {
            errors.push('Invalid email format');
        }
    }

    if (!isUpdate || data.department_id !== undefined) {
        if (data.department_id === undefined || data.department_id === null || data.department_id === '') {
            errors.push('Department ID is required');
        } else if (!Number.isInteger(Number(data.department_id)) || Number(data.department_id) <= 0) {
            errors.push('Department ID must be a positive integer');
        }
    }

    if (!isUpdate || data.year_of_study !== undefined) {
        if (data.year_of_study === undefined || data.year_of_study === null || data.year_of_study === '') {
            errors.push('Year of study is required');
        } else {
            const year = Number(data.year_of_study);
            if (!Number.isInteger(year) || year < 1 || year > 4) {
                errors.push('Year of study must be between 1 and 4');
            }
        }
    }

    if (data.phone !== undefined && data.phone !== null && data.phone !== '') {
        if (String(data.phone).length > 30) {
            errors.push('Phone number cannot exceed 30 characters');
        }
    }

    return errors;
}

const getStudents = asyncHandler(async (req, res) => {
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
                s.student_id,
                s.first_name,
                s.last_name,
                s.email,
                s.phone,
                s.department_id,
                s.year_of_study,
                d.department_name,
                d.department_code
            FROM students s
            LEFT JOIN departments d ON s.department_id = d.department_id
            ORDER BY s.student_id
        `);

        return res.status(200).json({
            success: true,
            message: 'Students retrieved successfully',
            data: rows
        });
    } catch (err) {
        throw err;
    }
});

const getStudentById = asyncHandler(async (req, res) => {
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
            message: 'Invalid student ID',
            error: 'Validation error'
        });
    }

    try {
        const pool = getPool();
        const [rows] = await pool.execute(`
            SELECT 
                s.student_id,
                s.first_name,
                s.last_name,
                s.email,
                s.phone,
                s.department_id,
                s.year_of_study,
                d.department_name,
                d.department_code
            FROM students s
            LEFT JOIN departments d ON s.department_id = d.department_id
            WHERE s.student_id = ?
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Student not found',
                error: 'Not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Student retrieved successfully',
            data: rows[0]
        });
    } catch (err) {
        throw err;
    }
});

const createStudent = asyncHandler(async (req, res) => {
    const dbStatus = getDbStatus();
    if (!dbStatus.available) {
        return res.status(503).json({
            success: false,
            message: 'Database connection unavailable',
            error: 'Service temporarily unavailable'
        });
    }

    const errors = validateStudent(req.body);
    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            error: errors.join(', ')
        });
    }

    const { first_name, last_name, email, phone, department_id, year_of_study } = req.body;

    try {
        const pool = getPool();
        const [result] = await pool.execute(`
            INSERT INTO students (first_name, last_name, email, phone, department_id, year_of_study)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [first_name.trim(), last_name.trim(), email.trim(), phone ? phone.trim() : null, department_id, year_of_study]);

        const [rows] = await pool.execute(`
            SELECT 
                s.student_id,
                s.first_name,
                s.last_name,
                s.email,
                s.phone,
                s.department_id,
                s.year_of_study,
                d.department_name,
                d.department_code
            FROM students s
            LEFT JOIN departments d ON s.department_id = d.department_id
            WHERE s.student_id = ?
        `, [result.insertId]);

        return res.status(201).json({
            success: true,
            message: 'Student created successfully',
            data: rows[0]
        });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Email already exists',
                error: 'Duplicate entry'
            });
        }
        throw err;
    }
});

const updateStudent = asyncHandler(async (req, res) => {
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
            message: 'Invalid student ID',
            error: 'Validation error'
        });
    }

    const errors = validateStudent(req.body, true);
    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            error: errors.join(', ')
        });
    }

    const allowedFields = ['first_name', 'last_name', 'email', 'phone', 'department_id', 'year_of_study'];
    const updates = [];
    const values = [];

    for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
            updates.push(`${field} = ?`);
            if (field === 'phone' && (req.body[field] === '' || req.body[field] === null)) {
                values.push(null);
            } else if (field === 'email' || field === 'first_name' || field === 'last_name') {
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
            UPDATE students SET ${updates.join(', ')} WHERE student_id = ?
        `, values);

        const [rows] = await pool.execute(`
            SELECT 
                s.student_id,
                s.first_name,
                s.last_name,
                s.email,
                s.phone,
                s.department_id,
                s.year_of_study,
                d.department_name,
                d.department_code
            FROM students s
            LEFT JOIN departments d ON s.department_id = d.department_id
            WHERE s.student_id = ?
        `, [id]);

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'Student not found',
                error: 'Not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Student updated successfully',
            data: rows[0]
        });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Email already exists',
                error: 'Duplicate entry'
            });
        }
        throw err;
    }
});

const deleteStudent = asyncHandler(async (req, res) => {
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
            message: 'Invalid student ID',
            error: 'Validation error'
        });
    }

    try {
        const pool = getPool();
        const [result] = await pool.execute('DELETE FROM students WHERE student_id = ?', [id]);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Student not found',
                error: 'Not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Student deleted successfully',
            data: { student_id: Number(id) }
        });
    } catch (err) {
        if (err.code === 'ER_ROW_IS_REFERENCED_2') {
            return res.status(409).json({
                success: false,
                message: 'Cannot delete student. Student has associated registrations, events organized, or attendance records.',
                error: 'Foreign key constraint'
            });
        }
        throw err;
    }
});

module.exports = {
    getStudents,
    getStudentById,
    createStudent,
    updateStudent,
    deleteStudent
};