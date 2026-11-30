const { getPool, ensureDbOrRespond } = require('../config/db');
const { asyncHandler } = require('../middleware/errorHandler');

const getSummary = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const pool = getPool();
    const [
        [students],
        [departments],
        [events],
        [registrations],
        [attendance],
        [revenue]
    ] = await Promise.all([
        pool.execute('SELECT COUNT(*) AS count FROM students'),
        pool.execute('SELECT COUNT(*) AS count FROM departments'),
        pool.execute('SELECT COUNT(*) AS count FROM events'),
        pool.execute("SELECT COUNT(*) AS count FROM registrations WHERE status = 'confirmed'"),
        pool.execute(`
            SELECT COUNT(*) AS count
            FROM attendance a
            INNER JOIN registrations r ON a.registration_id = r.registration_id
            WHERE r.status = 'confirmed'
        `),
        pool.execute(`
            SELECT COALESCE(SUM(p.amount), 0) AS total_revenue
            FROM payments p
            INNER JOIN registrations r ON p.registration_id = r.registration_id
            WHERE p.status = 'completed' AND r.status = 'confirmed'
        `)
    ]);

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
});

const getParticipation = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const pool = getPool();
    const [rows] = await pool.execute(`
        SELECT 
            department_id,
            department_name,
            department_code,
            total_students,
            total_registrations,
            participating_students
        FROM vw_department_participation
        ORDER BY total_registrations DESC
    `);

    return res.status(200).json({
        success: true,
        message: 'Department-wise participation retrieved successfully',
        data: rows
    });
});

const getEventPopularity = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const pool = getPool();
    const [rows] = await pool.execute(`
        SELECT 
            event_id,
            event_title AS title,
            start_time,
            end_time,
            venue_name,
            registration_count,
            unique_students
        FROM vw_event_popularity
        ORDER BY registration_count DESC, start_time
    `);

    return res.status(200).json({
        success: true,
        message: 'Event popularity retrieved successfully',
        data: rows
    });
});

const getAttendance = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const pool = getPool();
    const [rows] = await pool.execute(`
        SELECT 
            event_id,
            event_title AS title,
            start_time,
            total_registrations AS registered_count,
            total_attendance AS attended_count,
            attendance_percentage
        FROM vw_event_participation
        ORDER BY attendance_percentage DESC, start_time
    `);

    return res.status(200).json({
        success: true,
        message: 'Event-wise attendance analytics retrieved successfully',
        data: rows
    });
});

const getRevenue = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const pool = getPool();
    const [rows] = await pool.execute(`
        SELECT 
            event_id,
            event_title AS title,
            start_time,
            total_registrations,
            total_revenue,
            completed_payments,
            average_completed_payment AS average_payment
        FROM vw_event_revenue
        ORDER BY total_revenue DESC
    `);

    return res.status(200).json({
        success: true,
        message: 'Event-wise revenue analytics retrieved successfully',
        data: rows
    });
});

const getPaymentMethods = asyncHandler(async (req, res) => {
    if (!(await ensureDbOrRespond(res))) return;

    const pool = getPool();
    const [rows] = await pool.execute(`
        SELECT 
            payment_method,
            payment_count,
            total_amount,
            average_amount
        FROM vw_payment_summary
        WHERE status = 'completed'
        ORDER BY payment_count DESC
    `);

    return res.status(200).json({
        success: true,
        message: 'Payment method statistics retrieved successfully',
        data: rows
    });
});

module.exports = {
    getSummary,
    getParticipation,
    getEventPopularity,
    getAttendance,
    getRevenue,
    getPaymentMethods
};
