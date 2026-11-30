-- ============================================================================
-- SQL ANALYTICAL VIEWS
-- College Event Registration & Participation Analytics System
-- ============================================================================
-- This file contains reusable analytical views for common reporting needs.
-- 
-- Views provide:
-- 1. Simplified access to complex analytical queries
-- 2. Consistent results across different reports
-- 3. Performance benefits through query plan reuse
-- 4. Security through column-level access control
-- 
-- Database: college_event_analytics
-- MySQL Version: 8.0+ (supports CTEs, window functions)
-- ============================================================================

USE college_event_analytics;

-- ============================================================================
-- VIEW 1: vw_event_participation
-- Purpose: Comprehensive event participation summary with attendance metrics
-- ============================================================================
DROP VIEW IF EXISTS `vw_event_participation`;

CREATE VIEW `vw_event_participation` AS
SELECT 
    e.`event_id`,
    e.`title` AS `event_title`,
    e.`start_time`,
    e.`end_time`,
    e.`status` AS `event_status`,
    v.`venue_id`,
    v.`name` AS `venue_name`,
    v.`city` AS `venue_city`,
    v.`capacity` AS `venue_capacity`,
    COUNT(r.`registration_id`) AS `total_registrations`,
    COUNT(DISTINCT r.`student_id`) AS `unique_students`,
    COUNT(a.`attendance_id`) AS `total_attendance`,
    CASE 
        WHEN COUNT(r.`registration_id`) > 0 
        THEN ROUND(COUNT(a.`attendance_id`) / COUNT(r.`registration_id`) * 100, 2)
        ELSE 0
    END AS `attendance_percentage`
FROM `events` e
LEFT JOIN `venues` v ON e.`venue_id` = v.`venue_id`
LEFT JOIN `tickets` t ON e.`event_id` = t.`event_id`
LEFT JOIN `registrations` r ON t.`ticket_id` = r.`ticket_id`
LEFT JOIN `attendance` a ON r.`registration_id` = a.`registration_id`
GROUP BY 
    e.`event_id`, e.`title`, e.`start_time`, e.`end_time`, e.`status`,
    v.`venue_id`, v.`name`, v.`city`, v.`capacity`;

-- Usage example:
-- SELECT * FROM vw_event_participation ORDER BY attendance_percentage DESC;


-- ============================================================================
-- VIEW 2: vw_department_participation
-- Purpose: Department-wise participation analytics
-- ============================================================================
DROP VIEW IF EXISTS `vw_department_participation`;

CREATE VIEW `vw_department_participation` AS
SELECT 
    d.`department_id`,
    d.`department_name`,
    d.`department_code`,
    COUNT(DISTINCT s.`student_id`) AS `total_students`,
    COUNT(DISTINCT r.`registration_id`) AS `total_registrations`,
    COUNT(DISTINCT r.`student_id`) AS `participating_students`,
    ROUND(
        COUNT(DISTINCT r.`student_id`) / NULLIF(COUNT(DISTINCT s.`student_id`), 0) * 100, 
        2
    ) AS `participation_rate_percentage`
FROM `departments` d
LEFT JOIN `students` s ON d.`department_id` = s.`department_id`
LEFT JOIN `registrations` r ON s.`student_id` = r.`student_id`
GROUP BY 
    d.`department_id`, d.`department_name`, d.`department_code`;

-- Usage example:
-- SELECT * FROM vw_department_participation ORDER BY total_registrations DESC;


-- ============================================================================
-- VIEW 3: vw_event_revenue
-- Purpose: Event-wise revenue analysis with payment status breakdown
-- ============================================================================
DROP VIEW IF EXISTS `vw_event_revenue`;

CREATE VIEW `vw_event_revenue` AS
SELECT 
    e.`event_id`,
    e.`title` AS `event_title`,
    e.`start_time`,
    e.`end_time`,
    COUNT(r.`registration_id`) AS `total_registrations`,
    COALESCE(SUM(CASE WHEN p.`status` = 'completed' THEN p.`amount` ELSE 0 END), 0) AS `total_revenue`,
    COUNT(CASE WHEN p.`status` = 'completed' THEN p.`payment_id` END) AS `completed_payments`,
    COUNT(p.`payment_id`) AS `total_payments`,
    ROUND(AVG(CASE WHEN p.`status` = 'completed' THEN p.`amount` END), 2) AS `average_completed_payment`,
    COALESCE(SUM(p.`amount`), 0) AS `total_recorded_amount`,
    -- Successful payment amount (based on 'completed' status from actual dataset)
    COALESCE(SUM(CASE WHEN p.`status` = 'completed' THEN p.`amount` ELSE 0 END), 0) AS `successful_payment_amount`
FROM `events` e
LEFT JOIN `tickets` t ON e.`event_id` = t.`event_id`
LEFT JOIN `registrations` r ON t.`ticket_id` = r.`ticket_id`
LEFT JOIN `payments` p ON r.`registration_id` = p.`registration_id`
GROUP BY 
    e.`event_id`, e.`title`, e.`start_time`, e.`end_time`;

-- Usage example:
-- SELECT * FROM vw_event_revenue ORDER BY total_revenue DESC;


-- ============================================================================
-- VIEW 4: vw_event_popularity
-- Purpose: Event popularity ranking with registration and unique student metrics
-- ============================================================================
DROP VIEW IF EXISTS `vw_event_popularity`;

CREATE VIEW `vw_event_popularity` AS
SELECT 
    e.`event_id`,
    e.`title` AS `event_title`,
    e.`start_time`,
    e.`end_time`,
    e.`status` AS `event_status`,
    v.`name` AS `venue_name`,
    v.`city` AS `venue_city`,
    COUNT(r.`registration_id`) AS `registration_count`,
    COUNT(DISTINCT r.`student_id`) AS `unique_students`,
    ROUND(
        (COUNT(r.`registration_id`) - COUNT(DISTINCT r.`student_id`)) / NULLIF(COUNT(r.`registration_id`), 0) * 100, 
        2
    ) AS `repeat_registration_rate_percentage`
FROM `events` e
LEFT JOIN `venues` v ON e.`venue_id` = v.`venue_id`
LEFT JOIN `tickets` t ON e.`event_id` = t.`event_id`
LEFT JOIN `registrations` r ON t.`ticket_id` = r.`ticket_id`
GROUP BY 
    e.`event_id`, e.`title`, e.`start_time`, e.`end_time`, e.`status`,
    v.`name`, v.`city`;

-- Usage example:
-- SELECT * FROM vw_event_popularity ORDER BY registration_count DESC, start_time;


-- ============================================================================
-- ADDITIONAL USEFUL VIEWS
-- ============================================================================

-- ---------------------------------------------------------
-- VIEW 5: vw_student_activity
-- Purpose: Student-level activity summary
-- ---------------------------------------------------------
DROP VIEW IF EXISTS `vw_student_activity`;

CREATE VIEW `vw_student_activity` AS
SELECT 
    s.`student_id`,
    s.`first_name`,
    s.`last_name`,
    s.`email`,
    s.`department_id`,
    d.`department_name`,
    s.`year_of_study`,
    COUNT(DISTINCT r.`registration_id`) AS `total_registrations`,
    COUNT(DISTINCT a.`attendance_id`) AS `total_attendance`,
    COALESCE(SUM(CASE WHEN p.`status` = 'completed' THEN p.`amount` END), 0) AS `total_spent`,
    MAX(r.`registration_time`) AS `last_registration_date`,
    COUNT(DISTINCT CASE WHEN a.`attendance_id` IS NOT NULL THEN t.`event_id` END) AS `events_attended`
FROM `students` s
LEFT JOIN `departments` d ON s.`department_id` = d.`department_id`
LEFT JOIN `registrations` r ON s.`student_id` = r.`student_id`
LEFT JOIN `tickets` t ON r.`ticket_id` = t.`ticket_id`
LEFT JOIN `attendance` a ON r.`registration_id` = a.`registration_id`
LEFT JOIN `payments` p ON r.`registration_id` = p.`registration_id` AND p.`status` = 'completed'
GROUP BY 
    s.`student_id`, s.`first_name`, s.`last_name`, s.`email`,
    s.`department_id`, d.`department_name`, s.`year_of_study`;

-- Usage example:
-- SELECT * FROM vw_student_activity WHERE total_registrations > 0 ORDER BY total_registrations DESC;


-- ---------------------------------------------------------
-- VIEW 6: vw_venue_utilization
-- Purpose: Venue utilization and event hosting metrics
-- ---------------------------------------------------------
DROP VIEW IF EXISTS `vw_venue_utilization`;

CREATE VIEW `vw_venue_utilization` AS
SELECT 
    v.`venue_id`,
    v.`name` AS `venue_name`,
    v.`city`,
    v.`capacity`,
    COUNT(DISTINCT e.`event_id`) AS `events_hosted`,
    COALESCE(SUM(event_stats.`registration_count`), 0) AS `total_registrations`,
    COALESCE(SUM(event_stats.`attendance_count`), 0) AS `total_attendance`,
    ROUND(
        COALESCE(SUM(event_stats.`registration_count`), 0) / NULLIF(COUNT(DISTINCT e.`event_id`), 0), 
        2
    ) AS `avg_registrations_per_event`,
    ROUND(
        COALESCE(SUM(event_stats.`attendance_count`), 0) / NULLIF(v.`capacity` * COUNT(DISTINCT e.`event_id`), 0) * 100, 
        2
    ) AS `capacity_utilization_percentage`
FROM `venues` v
LEFT JOIN `events` e ON v.`venue_id` = e.`venue_id`
LEFT JOIN (
    SELECT 
        t.`event_id`,
        COUNT(r.`registration_id`) AS `registration_count`,
        COUNT(a.`attendance_id`) AS `attendance_count`
    FROM `tickets` t
    LEFT JOIN `registrations` r ON t.`ticket_id` = r.`ticket_id`
    LEFT JOIN `attendance` a ON r.`registration_id` = a.`registration_id`
    GROUP BY t.`event_id`
) event_stats ON e.`event_id` = event_stats.`event_id`
GROUP BY 
    v.`venue_id`, v.`name`, v.`city`, v.`capacity`;

-- Usage example:
-- SELECT * FROM vw_venue_utilization ORDER BY events_hosted DESC;


-- ---------------------------------------------------------
-- VIEW 7: vw_payment_summary
-- Purpose: Payment method and status summary
-- ---------------------------------------------------------
DROP VIEW IF EXISTS `vw_payment_summary`;

CREATE VIEW `vw_payment_summary` AS
SELECT 
    p.`payment_method`,
    p.`status`,
    COUNT(*) AS `payment_count`,
    COALESCE(SUM(p.`amount`), 0) AS `total_amount`,
    ROUND(AVG(p.`amount`), 2) AS `average_amount`,
    MIN(p.`amount`) AS `min_amount`,
    MAX(p.`amount`) AS `max_amount`
FROM `payments` p
GROUP BY 
    p.`payment_method`, p.`status`;

-- Usage example:
-- SELECT * FROM vw_payment_summary WHERE status = 'completed' ORDER BY payment_count DESC;


-- ============================================================================
-- NOTES ON VIEW DESIGN
-- ============================================================================
-- 
-- 1. All views use backticks for identifier quoting (MySQL best practice)
-- 2. Views avoid ORDER BY (let consumers sort as needed)
-- 3. Division operations use NULLIF to prevent division-by-zero errors
-- 4. COALESCE used for SUM to return 0 instead of NULL
-- 4. Views reference actual table/column names from schema.sql
-- 5. Views are designed for read-only analytical access
-- 6. JOINs are carefully chosen (LEFT JOIN to preserve all base entities)
-- 7. COUNT(DISTINCT ...) used where unique entity counts are needed
-- 8. Aggregate functions properly grouped by all non-aggregated columns
-- 
-- To drop all views: 
-- DROP VIEW IF EXISTS vw_event_participation, vw_department_participation, 
--     vw_event_revenue, vw_event_popularity, vw_student_activity, 
--     vw_venue_utilization, vw_payment_summary;
-- 
-- To refresh views after data changes, they auto-reflect latest data
-- (Views are virtual tables, not materialized)
-- 
-- For MySQL 5.7 compatibility: Replace CASE expressions with IF() if needed
-- ============================================================================