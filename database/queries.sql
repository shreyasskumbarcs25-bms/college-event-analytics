-- ============================================================================
-- SQL ANALYTICS QUERIES
-- College Event Registration & Participation Analytics System
-- ============================================================================
-- This file contains analytical queries demonstrating:
-- 1. Basic JOIN operations
-- 2. Aggregation and GROUP BY
-- 3. Subqueries
-- 4. Advanced analytical queries
-- 
-- All queries use the actual table and column names from schema.sql
-- Database: college_event_analytics
-- ============================================================================

USE college_event_analytics;

-- ============================================================================
-- SECTION 1: BASIC JOIN QUERIES
-- ============================================================================

-- ---------------------------------------------------------
-- 1.1 Display all students with their department names
-- ---------------------------------------------------------
-- Shows each student with their department information using INNER JOIN
-- since every student must belong to a department (NOT NULL FK)
SELECT 
    s.student_id,
    s.first_name,
    s.last_name,
    s.email,
    s.phone,
    s.year_of_study,
    d.department_id,
    d.department_name,
    d.department_code
FROM students s
INNER JOIN departments d ON s.department_id = d.department_id
ORDER BY s.student_id;

-- ---------------------------------------------------------
-- 1.2 Display all events with their venue names and organizer details
-- ---------------------------------------------------------
-- Uses LEFT JOIN for venue and organizer to preserve events even if 
-- references are missing (though FK constraints should prevent this)
SELECT 
    e.event_id,
    e.title,
    e.description,
    e.start_time,
    e.end_time,
    e.status,
    v.venue_id,
    v.name AS venue_name,
    v.address AS venue_address,
    v.city AS venue_city,
    v.capacity AS venue_capacity,
    s.student_id AS organizer_id,
    s.first_name AS organizer_first_name,
    s.last_name AS organizer_last_name,
    s.email AS organizer_email
FROM events e
LEFT JOIN venues v ON e.venue_id = v.venue_id
LEFT JOIN students s ON e.organizer_id = s.student_id
ORDER BY e.start_time DESC;

-- ---------------------------------------------------------
-- 1.3 Display all tickets with their corresponding event titles
-- ---------------------------------------------------------
-- Shows ticket categories with their parent event information
SELECT 
    t.ticket_id,
    t.event_id,
    e.title AS event_title,
    e.start_time AS event_start_time,
    t.name AS ticket_name,
    t.price,
    t.quantity_available,
    t.sale_start,
    t.sale_end
FROM tickets t
INNER JOIN events e ON t.event_id = e.event_id
ORDER BY e.event_id, t.ticket_id;

-- ---------------------------------------------------------
-- 1.4 Display all student registrations with student names, ticket names and event titles
-- ---------------------------------------------------------
-- Full registration trail: student -> registration -> ticket -> event
-- Uses INNER JOIN for required relationships, LEFT JOIN for optional fields
SELECT 
    r.registration_id,
    r.registration_time,
    r.status AS registration_status,
    s.student_id,
    s.first_name,
    s.last_name,
    s.email,
    t.ticket_id,
    t.name AS ticket_name,
    t.price AS ticket_price,
    e.event_id,
    e.title AS event_title,
    e.start_time AS event_start_time
FROM registrations r
INNER JOIN students s ON r.student_id = s.student_id
INNER JOIN tickets t ON r.ticket_id = t.ticket_id
INNER JOIN events e ON t.event_id = e.event_id
ORDER BY r.registration_time DESC;

-- ---------------------------------------------------------
-- 1.5 Display all attendance records with student and event information
-- ---------------------------------------------------------
-- Attendance chain: attendance -> registration -> student + ticket -> event
SELECT 
    a.attendance_id,
    a.checkin_time,
    a.checked_by,
    r.registration_id,
    r.registration_time,
    r.status AS registration_status,
    s.student_id,
    s.first_name,
    s.last_name,
    s.email,
    e.event_id,
    e.title AS event_title,
    e.start_time AS event_start_time,
    v.name AS venue_name
FROM attendance a
INNER JOIN registrations r ON a.registration_id = r.registration_id
INNER JOIN students s ON r.student_id = s.student_id
INNER JOIN tickets t ON r.ticket_id = t.ticket_id
INNER JOIN events e ON t.event_id = e.event_id
LEFT JOIN venues v ON e.venue_id = v.venue_id
ORDER BY a.checkin_time DESC;

-- ---------------------------------------------------------
-- 1.6 Display payment details along with registration and event information
-- ---------------------------------------------------------
-- Payment chain: payment -> registration -> student + ticket -> event
SELECT 
    p.payment_id,
    p.amount,
    p.payment_method,
    p.payment_time,
    p.status AS payment_status,
    p.transaction_reference,
    r.registration_id,
    r.registration_time,
    r.status AS registration_status,
    s.student_id,
    s.first_name,
    s.last_name,
    s.email,
    t.ticket_id,
    t.name AS ticket_name,
    t.price AS ticket_price,
    e.event_id,
    e.title AS event_title,
    e.start_time AS event_start_time
FROM payments p
INNER JOIN registrations r ON p.registration_id = r.registration_id
INNER JOIN students s ON r.student_id = s.student_id
INNER JOIN tickets t ON r.ticket_id = t.ticket_id
INNER JOIN events e ON t.event_id = e.event_id
ORDER BY p.payment_time DESC;


-- ============================================================================
-- SECTION 2: AGGREGATION AND GROUP BY
-- ============================================================================

-- ---------------------------------------------------------
-- 2.A Total number of students in each department
-- ---------------------------------------------------------
-- Simple COUNT with GROUP BY department
SELECT 
    d.department_id,
    d.department_name,
    d.department_code,
    COUNT(s.student_id) AS total_students
FROM departments d
LEFT JOIN students s ON d.department_id = s.department_id
GROUP BY d.department_id, d.department_name, d.department_code
ORDER BY total_students DESC;

-- ---------------------------------------------------------
-- 2.B Total number of registrations for every event
-- ---------------------------------------------------------
-- Counts registrations per event through the ticket relationship
SELECT 
    e.event_id,
    e.title,
    e.start_time,
    COUNT(r.registration_id) AS total_registrations
FROM events e
LEFT JOIN tickets t ON e.event_id = t.event_id
LEFT JOIN registrations r ON t.ticket_id = r.ticket_id
GROUP BY e.event_id, e.title, e.start_time
ORDER BY total_registrations DESC;

-- ---------------------------------------------------------
-- 2.C Most popular college events based on registration count
-- ---------------------------------------------------------
-- Events ranked by registration count with additional context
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
ORDER BY registration_count DESC, e.start_time;

-- ---------------------------------------------------------
-- 2.D Number of events organized by each student
-- ---------------------------------------------------------
-- Counts events where student is the organizer
SELECT 
    s.student_id,
    s.first_name,
    s.last_name,
    s.email,
    COUNT(e.event_id) AS events_organized
FROM students s
LEFT JOIN events e ON s.student_id = e.organizer_id
GROUP BY s.student_id, s.first_name, s.last_name, s.email
ORDER BY events_organized DESC;

-- ---------------------------------------------------------
-- 2.E Department-wise event participation
-- ---------------------------------------------------------
-- Distinguishes between total registrations and distinct participating students
SELECT 
    d.department_id,
    d.department_name,
    d.department_code,
    COUNT(DISTINCT s.student_id) AS total_students_in_dept,
    COUNT(DISTINCT r.registration_id) AS total_registrations,
    COUNT(DISTINCT r.student_id) AS distinct_participating_students
FROM departments d
LEFT JOIN students s ON d.department_id = s.department_id
LEFT JOIN registrations r ON s.student_id = r.student_id
GROUP BY d.department_id, d.department_name, d.department_code
ORDER BY total_registrations DESC;

-- ---------------------------------------------------------
-- 2.F Total attendance for each event
-- ---------------------------------------------------------
-- Counts actual attendance records per event
SELECT 
    e.event_id,
    e.title,
    e.start_time,
    COUNT(a.attendance_id) AS total_attendance
FROM events e
LEFT JOIN tickets t ON e.event_id = t.event_id
LEFT JOIN registrations r ON t.ticket_id = r.ticket_id
LEFT JOIN attendance a ON r.registration_id = a.registration_id
GROUP BY e.event_id, e.title, e.start_time
ORDER BY total_attendance DESC;

-- ---------------------------------------------------------
-- 2.G Event-wise attendance percentage
-- ---------------------------------------------------------
-- Calculates attendance rate using ROUND and NULLIF to avoid division by zero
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
ORDER BY attendance_percentage DESC, e.start_time;

-- Alternative using NULLIF for cleaner division-by-zero handling:
-- SELECT 
--     e.event_id,
--     e.title,
--     e.start_time,
--     COUNT(r.registration_id) AS registered_count,
--     COUNT(a.attendance_id) AS attended_count,
--     ROUND(COUNT(a.attendance_id) / NULLIF(COUNT(r.registration_id), 0) * 100, 2) AS attendance_percentage
-- FROM events e
-- LEFT JOIN tickets t ON e.event_id = t.event_id
-- LEFT JOIN registrations r ON t.ticket_id = r.ticket_id
-- LEFT JOIN attendance a ON r.registration_id = a.registration_id
-- GROUP BY e.event_id, e.title, e.start_time
-- ORDER BY attendance_percentage DESC, e.start_time;

-- ---------------------------------------------------------
-- 2.H Payment method distribution
-- ---------------------------------------------------------
-- Shows count, total amount, and average per payment method
-- Filters to 'completed' payments as per actual dataset (all are completed)
SELECT 
    payment_method,
    COUNT(*) AS payment_count,
    COALESCE(SUM(amount), 0) AS total_amount,
    ROUND(AVG(amount), 2) AS average_amount
FROM payments
WHERE status = 'completed'
GROUP BY payment_method
ORDER BY payment_count DESC;

-- ---------------------------------------------------------
-- 2.I Total payment amount grouped by payment status
-- ---------------------------------------------------------
-- Shows all payment statuses with their totals (dataset only has 'completed')
SELECT 
    status,
    COUNT(*) AS payment_count,
    COALESCE(SUM(amount), 0) AS total_amount,
    ROUND(AVG(amount), 2) AS average_amount
FROM payments
GROUP BY status
ORDER BY payment_count DESC;

-- ---------------------------------------------------------
-- 2.J Event-wise revenue analysis
-- ---------------------------------------------------------
-- Revenue per event from completed payments only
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
ORDER BY total_revenue DESC;


-- ============================================================================
-- SECTION 3: SUBQUERIES
-- ============================================================================

-- ---------------------------------------------------------
-- 3.1 Find events whose registration counts are above the average
-- ---------------------------------------------------------
-- Uses a scalar subquery to compute the average registration count
SELECT 
    e.event_id,
    e.title,
    e.start_time,
    reg_counts.registration_count
FROM events e
INNER JOIN (
    SELECT 
        e2.event_id,
        COUNT(r.registration_id) AS registration_count
    FROM events e2
    LEFT JOIN tickets t ON e2.event_id = t.event_id
    LEFT JOIN registrations r ON t.ticket_id = r.ticket_id
    GROUP BY e2.event_id
) reg_counts ON e.event_id = reg_counts.event_id
WHERE reg_counts.registration_count > (
    SELECT AVG(rc.registration_count)
    FROM (
        SELECT COUNT(r2.registration_id) AS registration_count
        FROM events e3
        LEFT JOIN tickets t2 ON e3.event_id = t2.event_id
        LEFT JOIN registrations r2 ON t2.ticket_id = r2.ticket_id
        GROUP BY e3.event_id
    ) rc
)
ORDER BY reg_counts.registration_count DESC;

-- ---------------------------------------------------------
-- 3.2 Find students who have registered for at least one event (using EXISTS)
-- ---------------------------------------------------------
-- EXISTS is efficient for existence checks
SELECT 
    s.student_id,
    s.first_name,
    s.last_name,
    s.email,
    s.department_id,
    s.year_of_study
FROM students s
WHERE EXISTS (
    SELECT 1
    FROM registrations r
    WHERE r.student_id = s.student_id
)
ORDER BY s.student_id;

-- ---------------------------------------------------------
-- 3.3 Find students who have NOT registered for any event (using NOT EXISTS)
-- ---------------------------------------------------------
-- NOT EXISTS finds students without any registration record
SELECT 
    s.student_id,
    s.first_name,
    s.last_name,
    s.email,
    s.department_id,
    s.year_of_study
FROM students s
WHERE NOT EXISTS (
    SELECT 1
    FROM registrations r
    WHERE r.student_id = s.student_id
)
ORDER BY s.student_id;

-- ---------------------------------------------------------
-- 3.4 Find the event with the highest registration count (scalar subquery)
-- ---------------------------------------------------------
-- Uses a derived table with a scalar subquery for the maximum
SELECT 
    e.event_id,
    e.title,
    e.start_time,
    reg_counts.registration_count
FROM events e
INNER JOIN (
    SELECT 
        e2.event_id,
        COUNT(r.registration_id) AS registration_count
    FROM events e2
    LEFT JOIN tickets t ON e2.event_id = t.event_id
    LEFT JOIN registrations r ON t.ticket_id = r.ticket_id
    GROUP BY e2.event_id
) reg_counts ON e.event_id = reg_counts.event_id
WHERE reg_counts.registration_count = (
    SELECT MAX(rc.registration_count)
    FROM (
        SELECT COUNT(r2.registration_id) AS registration_count
        FROM events e3
        LEFT JOIN tickets t2 ON e3.event_id = t2.event_id
        LEFT JOIN registrations r2 ON t2.ticket_id = r2.ticket_id
        GROUP BY e3.event_id
    ) rc
);

-- ---------------------------------------------------------
-- 3.5 Additional subquery: Students with above-average registrations
-- ---------------------------------------------------------
-- Finds students whose registration count exceeds the student average
SELECT 
    s.student_id,
    s.first_name,
    s.last_name,
    s.email,
    student_regs.reg_count
FROM students s
INNER JOIN (
    SELECT 
        r.student_id,
        COUNT(r.registration_id) AS reg_count
    FROM registrations r
    GROUP BY r.student_id
) student_regs ON s.student_id = student_regs.student_id
WHERE student_regs.reg_count > (
    SELECT AVG(sr.reg_count)
    FROM (
        SELECT COUNT(r2.registration_id) AS reg_count
        FROM registrations r2
        GROUP BY r2.student_id
    ) sr
)
ORDER BY student_regs.reg_count DESC;

-- ---------------------------------------------------------
-- 3.6 Additional subquery: Events with zero attendance
-- ---------------------------------------------------------
-- Uses NOT EXISTS to find events where no attendance was recorded
SELECT 
    e.event_id,
    e.title,
    e.start_time,
    e.end_time
FROM events e
WHERE NOT EXISTS (
    SELECT 1
    FROM tickets t
    INNER JOIN registrations r ON t.ticket_id = r.ticket_id
    INNER JOIN attendance a ON r.registration_id = a.registration_id
    WHERE t.event_id = e.event_id
)
ORDER BY e.start_time;


-- ============================================================================
-- SECTION 4: ADVANCED ANALYTICAL QUERIES
-- ============================================================================

-- ---------------------------------------------------------
-- 4.1 Department-wise participation across different events
-- ---------------------------------------------------------
-- Shows which departments participate in which events
SELECT 
    d.department_id,
    d.department_name,
    e.event_id,
    e.title AS event_title,
    e.start_time,
    COUNT(DISTINCT s.student_id) AS participating_students,
    COUNT(r.registration_id) AS total_registrations
FROM departments d
INNER JOIN students s ON d.department_id = s.department_id
INNER JOIN registrations r ON s.student_id = r.student_id
INNER JOIN tickets t ON r.ticket_id = t.ticket_id
INNER JOIN events e ON t.event_id = e.event_id
GROUP BY d.department_id, d.department_name, e.event_id, e.title, e.start_time
ORDER BY d.department_name, total_registrations DESC;

-- ---------------------------------------------------------
-- 4.2 Students who registered but did not attend
-- ---------------------------------------------------------
-- Finds registrations without corresponding attendance record
SELECT 
    r.registration_id,
    r.registration_time,
    r.status AS registration_status,
    s.student_id,
    s.first_name,
    s.last_name,
    s.email,
    e.event_id,
    e.title AS event_title,
    e.start_time AS event_start_time
FROM registrations r
INNER JOIN students s ON r.student_id = s.student_id
INNER JOIN tickets t ON r.ticket_id = t.ticket_id
INNER JOIN events e ON t.event_id = e.event_id
LEFT JOIN attendance a ON r.registration_id = a.registration_id
WHERE a.attendance_id IS NULL
ORDER BY e.start_time DESC, s.last_name;

-- ---------------------------------------------------------
-- 4.3 Events with zero attendance
-- ---------------------------------------------------------
-- Events where no attendance records exist for any registration
-- Uses HAVING to correctly filter after aggregation: events with >=1 registration but 0 attendance
SELECT 
    e.event_id,
    e.title,
    e.start_time,
    e.end_time,
    COUNT(DISTINCT r.registration_id) AS total_registrations
FROM events e
LEFT JOIN tickets t ON e.event_id = t.event_id
LEFT JOIN registrations r ON t.ticket_id = r.ticket_id
LEFT JOIN attendance a ON r.registration_id = a.registration_id
GROUP BY e.event_id, e.title, e.start_time, e.end_time
HAVING COUNT(DISTINCT r.registration_id) > 0  -- At least one registration
   AND COUNT(a.attendance_id) = 0              -- Zero attendance records
ORDER BY e.start_time;

-- ---------------------------------------------------------
-- 4.4 Events with registrations from multiple departments
-- ---------------------------------------------------------
-- Shows events that attracted students from more than one department
SELECT 
    e.event_id,
    e.title,
    e.start_time,
    COUNT(DISTINCT s.student_id) AS total_students,
    COUNT(DISTINCT s.department_id) AS distinct_departments,
    COUNT(r.registration_id) AS total_registrations
FROM events e
LEFT JOIN tickets t ON e.event_id = t.event_id
LEFT JOIN registrations r ON t.ticket_id = r.ticket_id
LEFT JOIN students s ON r.student_id = s.student_id
GROUP BY e.event_id, e.title, e.start_time
HAVING COUNT(DISTINCT s.department_id) > 1
ORDER BY distinct_departments DESC, total_registrations DESC;

-- ---------------------------------------------------------
-- 4.5 Venues and their hosted events
-- ---------------------------------------------------------
-- Lists each venue with event count and total registrations
-- Uses a derived table for registration counts per event, then joins to venues and events
SELECT 
    v.venue_id,
    v.name AS venue_name,
    v.city,
    v.capacity,
    COUNT(DISTINCT e.event_id) AS events_hosted,
    COALESCE(SUM(event_regs.registration_count), 0) AS total_registrations_at_venue
FROM venues v
LEFT JOIN events e ON v.venue_id = e.venue_id
LEFT JOIN (
    SELECT 
        t.event_id,
        COUNT(r.registration_id) AS registration_count
    FROM tickets t
    LEFT JOIN registrations r ON t.ticket_id = r.ticket_id
    GROUP BY t.event_id
) event_regs ON e.event_id = event_regs.event_id
GROUP BY v.venue_id, v.name, v.city, v.capacity
ORDER BY events_hosted DESC, total_registrations_at_venue DESC;

-- ---------------------------------------------------------
-- 4.6 Events with the highest attendance percentage (top 5)
-- ---------------------------------------------------------
-- Attendance percentage with minimum registration threshold
SELECT 
    e.event_id,
    e.title,
    e.start_time,
    COUNT(r.registration_id) AS registered_count,
    COUNT(a.attendance_id) AS attended_count,
    ROUND(COUNT(a.attendance_id) / NULLIF(COUNT(r.registration_id), 0) * 100, 2) AS attendance_percentage
FROM events e
LEFT JOIN tickets t ON e.event_id = t.event_id
LEFT JOIN registrations r ON t.ticket_id = r.ticket_id
LEFT JOIN attendance a ON r.registration_id = a.registration_id
GROUP BY e.event_id, e.title, e.start_time
HAVING COUNT(r.registration_id) >= 10  -- Minimum 10 registrations for meaningful percentage
ORDER BY attendance_percentage DESC, attended_count DESC
LIMIT 5;

-- ---------------------------------------------------------
-- 4.7 Student participation trends over time
-- ---------------------------------------------------------
-- Monthly registration counts showing participation trends
SELECT 
    DATE_FORMAT(r.registration_time, '%Y-%m') AS registration_month,
    COUNT(r.registration_id) AS monthly_registrations,
    COUNT(DISTINCT r.student_id) AS unique_students_per_month
FROM registrations r
GROUP BY DATE_FORMAT(r.registration_time, '%Y-%m')
ORDER BY registration_month;

-- ---------------------------------------------------------
-- 4.8 Revenue by payment method and event
-- ---------------------------------------------------------
-- Cross-tabulation style: revenue per event broken down by payment method
SELECT 
    e.event_id,
    e.title,
    p.payment_method,
    COUNT(p.payment_id) AS payment_count,
    COALESCE(SUM(p.amount), 0) AS total_revenue
FROM events e
LEFT JOIN tickets t ON e.event_id = t.event_id
LEFT JOIN registrations r ON t.ticket_id = r.ticket_id
LEFT JOIN payments p ON r.registration_id = p.registration_id AND p.status = 'completed'
GROUP BY e.event_id, e.title, p.payment_method
ORDER BY e.event_id, total_revenue DESC;

-- ---------------------------------------------------------
-- 4.9 Top paying students (by total payment amount)
-- ---------------------------------------------------------
-- Students who have spent the most on event registrations
SELECT 
    s.student_id,
    s.first_name,
    s.last_name,
    s.email,
    COUNT(p.payment_id) AS total_payments,
    COALESCE(SUM(p.amount), 0) AS total_spent,
    ROUND(AVG(p.amount), 2) AS average_payment
FROM students s
LEFT JOIN registrations r ON s.student_id = r.student_id
LEFT JOIN payments p ON r.registration_id = p.registration_id AND p.status = 'completed'
GROUP BY s.student_id, s.first_name, s.last_name, s.email
HAVING total_spent > 0
ORDER BY total_spent DESC
LIMIT 10;

-- ---------------------------------------------------------
-- 4.10 Registration status distribution
-- ---------------------------------------------------------
-- Count of registrations by status
SELECT 
    status,
    COUNT(*) AS count,
    COALESCE(ROUND(COUNT(*) * 100.0 / NULLIF((SELECT COUNT(*) FROM registrations), 0), 2), 0) AS percentage
FROM registrations
GROUP BY status
ORDER BY count DESC;


-- ============================================================================
-- END OF QUERIES
-- ============================================================================