const { getPool, getDbStatus } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');

function validateAttendance(data) {
    const errors = [];

    if (data.registration_id === undefined || data.registration_id === null || data.registration_id === '') {
        errors.push('Registration ID is required');
    } else if (!Number.isInteger(Number(data.registration_id)) || Number(data.registration_id) <= 0) {
        errors.push('Registration ID must be a positive integer');
    }

    if (data.checkin_time === undefined || data.checkin_time === null || data.checkin_time === '') {
        errors.push('Check-in time is required');
    } else if (!/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/.test(data.checkin_time)) {
        errors.push('Check-in time must be in YYYY-MM-DD HH:MM:SS format');
    }

    if (data.checked_by !== undefined && data.checked_by !== null && data.checked_by !== '') {
        if (!Number.isInteger(Number(data.checked_by)) || Number(data.checked_by) <= 0) {
            errors.push('Checked by must be a positive integer');
        }
    }

    return errors;
}

const getAttendance = asyncHandler(async (req, res) => {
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
                a.attendance_id,
                a.registration_id,
                a.checkin_time,
                a.checked_by,
                s.first_name AS checked_by_first_name,
                s.last_name AS checked_by_last_name,
                r.student_id,
                st.first_name AS student_first_name,
                st.last_name AS student_last_name,
                t.name AS ticket_name,
                e.event_id,
                e.title AS event_title
            FROM attendance a
            LEFT JOIN registrations r ON a.registration_id = r.registration_id
            LEFT JOIN students st ON r.student_id = st.student_id
            LEFT JOIN tickets t ON r.ticket_id = t.ticket_id
            LEFT JOIN events e ON t.event_id = e.event_id
            LEFT JOIN students s ON a.checked_by = s.student_id
            ORDER BY a.checkin_time DESC
        `);

        return res.status(200).json({
            success: true,
            message: 'Attendance records retrieved successfully',
            data: rows
        });
    } catch (err) {
        throw err;
    }
});

const getAttendanceByRegistration = asyncHandler(async (req, res) => {
    const dbStatus = getDbStatus();
    if (!dbStatus.available) {
        return res.status(503).json({
            success: false,
            message: 'Database connection unavailable',
            error: 'Service temporarily unavailable'
        });
    }

    const { registrationId } = req.params;
    if (!Number.isInteger(Number(registrationId)) || Number(registrationId) <= 0) {
        return res.status(400).json({
            success: false,
            message: 'Invalid registration ID',
            error: 'Validation error'
        });
    }

    try {
        const pool = getPool();
        const [rows] = await pool.execute(`
            SELECT 
                a.attendance_id,
                a.registration_id,
                a.checkin_time,
                a.checked_by,
                s.first_name AS checked_by_first_name,
                s.last_name AS checked_by_last_name
            FROM attendance a
            LEFT JOIN students s ON a.checked_by = s.student_id
            WHERE a.registration_id = ?
        `, [registrationId]);

        if (rows.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'No attendance record found for this registration',
                error: 'Not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Attendance record retrieved successfully',
            data: rows[0]
        });
    } catch (err) {
        throw err;
    }
});

const createAttendance = asyncHandler(async (req, res) => {
    const dbStatus = getDbStatus();
    if (!dbStatus.available) {
        return res.status(503).json({
            success: false,
            message: 'Database connection unavailable',
            error: 'Service temporarily unavailable'
        });
    }

    const errors = validateAttendance(req.body);
    if (errors.length > 0) {
        return res.status(400).json({
            success: false,
            message: 'Validation failed',
            error: errors.join(', ')
        });
    }

    const { registration_id, checkin_time, checked_by } = req.body;

    try {
        const pool = getPool();

        const [regCheck] = await pool.execute('SELECT registration_id FROM registrations WHERE registration_id = ?', [registration_id]);
        if (regCheck.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Registration does not exist',
                error: 'Foreign key constraint violation'
            });
        }

        if (checked_by) {
            const [studentCheck] = await pool.execute('SELECT student_id FROM students WHERE student_id = ?', [checked_by]);
            if (studentCheck.length === 0) {
                return res.status(400).json({
                    success: false,
                    message: 'Checked-by student does not exist',
                    error: 'Foreign key constraint violation'
                });
            }
        }

        const [result] = await pool.execute(`
            INSERT INTO attendance (registration_id, checkin_time, checked_by)
            VALUES (?, ?, ?)
        `, [registration_id, checkin_time, checked_by || null]);

        const [rows] = await pool.execute(`
            SELECT 
                a.attendance_id,
                a.registration_id,
                a.checkin_time,
                a.checked_by,
                s.first_name AS checked_by_first_name,
                s.last_name AS checked_by_last_name
            FROM attendance a
            LEFT JOIN students s ON a.checked_by = s.student_id
            WHERE a.attendance_id = ?
        `, [result.insertId]);

        return res.status(201).json({
            success: true,
            message: 'Attendance recorded successfully',
            data: rows[0]
        });
    } catch (err) {
        if (err.code === 'ER_DUP_ENTRY') {
            return res.status(409).json({
                success: false,
                message: 'Attendance already recorded for this registration',
                error: 'Duplicate entry'
            });
        }
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                success: false,
                message: 'Invalid registration ID or checked-by student ID',
                error: 'Foreign key constraint violation'
            });
        }
        throw err;
    }
});

const deleteAttendance = asyncHandler(async (req, res) => {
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
            message: 'Invalid attendance ID',
            error: 'Validation error'
        });
    }

    try {
        const pool = getPool();
        const [result] = await pool.execute(
            'DELETE FROM attendance WHERE attendance_id = ?',
            [id]
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Attendance record not found',
                error: 'Not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Attendance record deleted successfully'
        });
    } catch (err) {
        throw err;
    }
});

module.exports = {
    getAttendance,
    getAttendanceByRegistration,
    createAttendance,
    deleteAttendance
};