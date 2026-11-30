const { getPool, ensureDbOrRespond } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');
const {
    ensureObjectBody,
    isPositiveInt,
    isValidEmail,
    isValidPhone,
    parseIdParam,
    sendValidationError
} = require('../utils/validators');

const STUDENT_SELECT = `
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
`;

function validateStudent(data, isUpdate = false) {
    const errors = [];

    if (!isUpdate || data.first_name !== undefined) {
        if (typeof data.first_name !== 'string' || data.first_name.trim() === '') {
            errors.push('First name is required');
        } else if (data.first_name.trim().length > 80) {
            errors.push('First name cannot exceed 80 characters');
        }
    }

    if (!isUpdate || data.last_name !== undefined) {
        if (typeof data.last_name !== 'string' || data.last_name.trim() === '') {
            errors.push('Last name is required');
        } else if (data.last_name.trim().length > 80) {
            errors.push('Last name cannot exceed 80 characters');
        }
    }

    if (!isUpdate || data.email !== undefined) {
        if (typeof data.email !== 'string' || data.email.trim() === '') {
            errors.push('Email is required');
        } else if (!isValidEmail(data.email)) {
            errors.push('Invalid email format');
        }
    }

    if (!isUpdate || data.department_id !== undefined) {
        if (data.department_id === undefined || data.department_id === null || data.department_id === '') {
            errors.push('Department ID is required');
        } else if (!isPositiveInt(data.department_id)) {
            errors.push('Department ID must be a positive integer');
        }
    }

    if (!isUpdate || data.year_of_study !== undefined) {
        if (data.year_of_study === undefined || data.year_of_study === null || data.year_of_study === '') {
            errors.push('Year of study is required');
        } else if (!isPositiveInt(data.year_of_study) || Number(String(data.year_of_study).trim()) > 4) {
            errors.push('Year of study must be between 1 and 4');
        }
    }

    if (data.phone !== undefined && data.phone !== null && String(data.phone).trim() !== '') {
        if (typeof data.phone !== 'string' || !isValidPhone(data.phone)) {
            errors.push('Phone number must be 5-30 characters using digits, spaces, +, -, or parentheses');
        }
    }

    return errors;
}

const getStudents = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const pool = getPool();
    const [rows] = await pool.execute(`${STUDENT_SELECT} ORDER BY s.student_id`);

    return res.status(200).json({
        success: true,
        message: 'Students retrieved successfully',
        data: rows
    });
});

const getStudentById = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'student ID', res);
    if (!id) return;

    const pool = getPool();
    const [rows] = await pool.execute(`${STUDENT_SELECT} WHERE s.student_id = ?`, [id]);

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
});

const createStudent = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;
    if (!ensureObjectBody(req, res)) return;

    const errors = validateStudent(req.body);
    if (errors.length > 0) {
        return sendValidationError(res, errors);
    }

    const { first_name, last_name, email, phone, department_id, year_of_study } = req.body;
    const cleanPhone = typeof phone === 'string' && phone.trim() !== '' ? phone.trim() : null;

    try {
        const pool = getPool();
        const [result] = await pool.execute(`
            INSERT INTO students (first_name, last_name, email, phone, department_id, year_of_study)
            VALUES (?, ?, ?, ?, ?, ?)
        `, [
            first_name.trim(),
            last_name.trim(),
            email.trim(),
            cleanPhone,
            Number(String(department_id).trim()),
            Number(String(year_of_study).trim())
        ]);

        const [rows] = await pool.execute(`${STUDENT_SELECT} WHERE s.student_id = ?`, [result.insertId]);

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
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                success: false,
                message: 'Invalid department ID',
                error: 'Foreign key constraint violation'
            });
        }
        throw err;
    }
});

const updateStudent = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'student ID', res);
    if (!id) return;
    if (!ensureObjectBody(req, res)) return;

    const errors = validateStudent(req.body, true);
    if (errors.length > 0) {
        return sendValidationError(res, errors);
    }

    const allowedFields = ['first_name', 'last_name', 'email', 'phone', 'department_id', 'year_of_study'];
    const updates = [];
    const values = [];

    for (const field of allowedFields) {
        if (req.body[field] !== undefined) {
            updates.push(`${field} = ?`);
            if (field === 'phone') {
                const raw = req.body[field];
                values.push(typeof raw === 'string' && raw.trim() !== '' ? raw.trim() : null);
            } else if (field === 'department_id' || field === 'year_of_study') {
                values.push(Number(String(req.body[field]).trim()));
            } else {
                values.push(String(req.body[field]).trim());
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
            UPDATE students SET ${updates.join(', ')} WHERE student_id = ?
        `, values);

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Student not found',
                error: 'Not found'
            });
        }

        const [rows] = await pool.execute(`${STUDENT_SELECT} WHERE s.student_id = ?`, [id]);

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
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                success: false,
                message: 'Invalid department ID',
                error: 'Foreign key constraint violation'
            });
        }
        throw err;
    }
});

const deleteStudent = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'student ID', res);
    if (!id) return;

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
            data: { student_id: id }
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
