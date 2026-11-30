const { getPool, ensureDbOrRespond } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');
const {
    ensureObjectBody,
    isPositiveInt,
    isValidDateTime,
    parseIdParam,
    sendValidationError
} = require('../utils/validators');

const ATTENDANCE_SELECT = `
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
`;

function validateAttendance(data, isUpdate = false) {
    const errors = [];

    if (!isUpdate) {
        if (data.registration_id === undefined || data.registration_id === null || data.registration_id === '') {
            errors.push('Registration ID is required');
        } else if (!isPositiveInt(data.registration_id)) {
            errors.push('Registration ID must be a positive integer');
        }
    }

    if (!isUpdate || data.checkin_time !== undefined) {
        if (!data.checkin_time || String(data.checkin_time).trim() === '') {
            errors.push('Check-in time is required');
        } else if (!isValidDateTime(String(data.checkin_time).trim())) {
            errors.push('Check-in time must be a valid date in YYYY-MM-DD HH:MM:SS format');
        }
    }

    if (data.checked_by !== undefined && data.checked_by !== null && String(data.checked_by).trim() !== '') {
        if (!isPositiveInt(data.checked_by)) {
            errors.push('Checked by must be a positive integer');
        }
    }

    return errors;
}

const getAttendance = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const pool = getPool();
    const [rows] = await pool.execute(`${ATTENDANCE_SELECT} ORDER BY a.checkin_time DESC`);

    return res.status(200).json({
        success: true,
        message: 'Attendance records retrieved successfully',
        data: rows
    });
});

const getAttendanceByRegistration = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const registrationId = parseIdParam(req.params.registrationId, 'registration ID', res);
    if (!registrationId) return;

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
});

const createAttendance = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;
    if (!ensureObjectBody(req, res)) return;

    const errors = validateAttendance(req.body);
    if (errors.length > 0) {
        return sendValidationError(res, errors);
    }

    const registrationId = Number(String(req.body.registration_id).trim());
    const checkinTime = String(req.body.checkin_time).trim();
    const checkedBy = req.body.checked_by !== undefined && req.body.checked_by !== null && String(req.body.checked_by).trim() !== ''
        ? Number(String(req.body.checked_by).trim())
        : null;

    try {
        const pool = getPool();

        const [regRows] = await pool.execute(
            'SELECT registration_id, status FROM registrations WHERE registration_id = ?',
            [registrationId]
        );
        if (regRows.length === 0) {
            return res.status(400).json({
                success: false,
                message: 'Registration does not exist',
                error: 'Foreign key constraint violation'
            });
        }
        if (regRows[0].status !== 'confirmed') {
            return res.status(400).json({
                success: false,
                message: `Cannot record attendance for a ${regRows[0].status} registration`,
                error: 'Business rule violation'
            });
        }

        const [result] = await pool.execute(`
            INSERT INTO attendance (registration_id, checkin_time, checked_by)
            VALUES (?, ?, ?)
        `, [registrationId, checkinTime, checkedBy]);

        const [rows] = await pool.execute(`${ATTENDANCE_SELECT} WHERE a.attendance_id = ?`, [result.insertId]);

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

const updateAttendance = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'attendance ID', res);
    if (!id) return;
    if (!ensureObjectBody(req, res)) return;

    const errors = validateAttendance(req.body, true);
    if (errors.length > 0) {
        return sendValidationError(res, errors);
    }

    const updates = [];
    const values = [];

    if (req.body.checkin_time !== undefined) {
        updates.push('checkin_time = ?');
        values.push(String(req.body.checkin_time).trim());
    }
    if (req.body.checked_by !== undefined) {
        updates.push('checked_by = ?');
        const raw = req.body.checked_by;
        values.push(raw !== null && String(raw).trim() !== '' ? Number(String(raw).trim()) : null);
    }

    if (updates.length === 0) {
        return sendValidationError(res, ['No valid fields to update']);
    }

    values.push(id);

    try {
        const pool = getPool();
        const [result] = await pool.execute(
            `UPDATE attendance SET ${updates.join(', ')} WHERE attendance_id = ?`,
            values
        );

        if (result.affectedRows === 0) {
            return res.status(404).json({
                success: false,
                message: 'Attendance record not found',
                error: 'Not found'
            });
        }

        const [rows] = await pool.execute(`${ATTENDANCE_SELECT} WHERE a.attendance_id = ?`, [id]);

        return res.status(200).json({
            success: true,
            message: 'Attendance record updated successfully',
            data: rows[0]
        });
    } catch (err) {
        if (err.code === 'ER_NO_REFERENCED_ROW_2') {
            return res.status(400).json({
                success: false,
                message: 'Invalid checked-by student ID',
                error: 'Foreign key constraint violation'
            });
        }
        throw err;
    }
});

const deleteAttendance = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const id = parseIdParam(req.params.id, 'attendance ID', res);
    if (!id) return;

    const pool = getPool();
    const [result] = await pool.execute('DELETE FROM attendance WHERE attendance_id = ?', [id]);

    if (result.affectedRows === 0) {
        return res.status(404).json({
            success: false,
            message: 'Attendance record not found',
            error: 'Not found'
        });
    }

    return res.status(200).json({
        success: true,
        message: 'Attendance record deleted successfully',
        data: { attendance_id: id }
    });
});

module.exports = {
    getAttendance,
    getAttendanceByRegistration,
    createAttendance,
    updateAttendance,
    deleteAttendance
};
