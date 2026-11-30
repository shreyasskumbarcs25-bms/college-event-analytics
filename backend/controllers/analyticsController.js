const { getPool, getDbStatus } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');

const getSummary = asyncHandler(async (req, res) => {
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

        const [students] = await pool.execute('SELECT COUNT(*) AS count FROM students');
        const [departments] = await pool.execute('SELECT COUNT(*) AS count FROM departments');
        const [events] = await pool.execute('SELECT COUNT(*) AS count FROM events');
        const [registrations] = await pool.execute('SELECT COUNT(*) AS count FROM registrations');
        const [attendance] = await pool.execute('SELECT COUNT(*) AS count FROM attendance');
        const [revenue] = await pool.execute(`
            SELECT COALESCE(SUM(amount), 0) AS total_revenue
            FROM payments
            WHERE status = 'completed'
        `);

        return res.status(200).json({
            success: true,
            message: 'Summary analytics retrieved successfully',
            data: {
                total_students: students[0].count,
                total_departments: departments[0].count,
                total_events: events[0].count,
                total_registrations: registrations[0].count,
                total_attendance_records: attendance[0].count,
                total_revenue: Number(revenue[0].total_revenue)
            }
        });
    } catch (err) {
        throw err;
    }
});

const getParticipation = asyncHandler(async (req, res) => {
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
                d.department_id,
                d.department_name,
                d.department_code,
                COUNT(DISTINCT s.student_id) AS total_students,
                COUNT(DISTINCT r.registration_id) AS total_registrations,
                COUNT(DISTINCT r.student_id) AS participating_students
            FROM departments d
            LEFT JOIN students s ON d.department_id = s.department_id
            LEFT JOIN registrations r ON s.student_id = r.student_id
            GROUP BY d.department_id, d.department_name, d.department_code
            ORDER BY total_registrations DESC
        `);

        return res.status(200).json({
            success: true,
            message: 'Department-wise participation retrieved successfully',
            data: rows
        });
    } catch (err) {
        throw err;
    }
});

const getEventPopularity = asyncHandler(async (req, res) => {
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
                e.event_id,
                e.title,
                e.start_time,
                e.end_time,
                v.name AS venue_name,
                COUNT(r.registration_id) AS registration_count,
                COUNT(DISTINCT r.student_id) AS unique_students
            FROM events e
            LEFT JOIN venues v ON e.venue_id = v.venue_id
            LEFT JOIN tickets t ON e.event_id = t.event_id
            LEFT JOIN registrations r ON t.ticket_id = r.ticket_id
            GROUP BY e.event_id, e.title, e.start_time, e.end_time, v.name
            ORDER BY registration_count DESC, e.start_time
        `);

        return res.status(200).json({
            success: true,
            message: 'Event popularity retrieved successfully',
            data: rows
        });
    } catch (err) {
        throw err;
    }
});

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
                e.event_id,
                e.title,
                e.start_time,
                COUNT(r.registration_id) AS registered_count,
                COUNT(a.attendance_id) AS attended_count,
                CASE 
                    WHEN COUNT(r.registration_id) > 0 
                    THEN ROUND(COUNT(a.attendance_id) / COUNT(r.registration_id) * 100, 2)
                    ELSE 0
                END AS attendance_percentage
            FROM events e
            LEFT JOIN tickets t ON e.event_id = t.event_id
            LEFT JOIN registrations r ON t.ticket_id = r.ticket_id
            LEFT JOIN attendance a ON r.registration_id = a.registration_id
            GROUP BY e.event_id, e.title, e.start_time
            ORDER BY attendance_percentage DESC, e.start_time
        `);

        return res.status(200).json({
            success: true,
            message: 'Event-wise attendance analytics retrieved successfully',
            data: rows
        });
    } catch (err) {
        throw err;
    }
});

const getRevenue = asyncHandler(async (req, res) => {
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
                e.event_id,
                e.title,
                e.start_time,
                COUNT(r.registration_id) AS total_registrations,
                COALESCE(SUM(p.amount), 0) AS total_revenue,
                COUNT(p.payment_id) AS completed_payments,
                ROUND(AVG(p.amount), 2) AS average_payment
            FROM events e
            LEFT JOIN tickets t ON e.event_id = t.event_id
            LEFT JOIN registrations r ON t.ticket_id = r.ticket_id
            LEFT JOIN payments p ON r.registration_id = p.registration_id AND p.status = 'completed'
            GROUP BY e.event_id, e.title, e.start_time
            ORDER BY total_revenue DESC
        `);

        return res.status(200).json({
            success: true,
            message: 'Event-wise revenue analytics retrieved successfully',
            data: rows
        });
    } catch (err) {
        throw err;
    }
});

const getPaymentMethods = asyncHandler(async (req, res) => {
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
                payment_method,
                COUNT(*) AS payment_count,
                COALESCE(SUM(amount), 0) AS total_amount,
                ROUND(AVG(amount), 2) AS average_amount
            FROM payments
            WHERE status = 'completed'
            GROUP BY payment_method
            ORDER BY payment_count DESC
        `);

        return res.status(200).json({
            success: true,
            message: 'Payment method statistics retrieved successfully',
            data: rows
        });
    } catch (err) {
        throw err;
    }
});

module.exports = {
    getSummary,
    getParticipation,
    getEventPopularity,
    getAttendance,
    getRevenue,
    getPaymentMethods
};