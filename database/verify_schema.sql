-- ============================================================
-- Database Verification Script
-- Run this AFTER executing schema.sql to verify setup.
-- Note: The unique constraint on registrations.(student_id, ticket_id)
--       was intentionally removed to allow multiple registrations
--       by the same student for the same ticket type (different times).
-- ============================================================

USE college_event_analytics;

-- 1. Check that the database exists
SELECT 'college_event_analytics' AS database_name,
       CASE WHEN COUNT(*) > 0 THEN 'EXISTS' ELSE 'MISSING' END AS status
FROM information_schema.schemata
WHERE schema_name = 'college_event_analytics';

-- 2. Count tables in the project database
SELECT 'college_event_analytics' AS database_name,
       COUNT(*) AS table_count
FROM information_schema.tables
WHERE table_schema = 'college_event_analytics'
  AND table_type = 'BASE TABLE';

-- 3. List all tables
SELECT table_name
FROM information_schema.tables
WHERE table_schema = 'college_event_analytics'
  AND table_type = 'BASE TABLE'
ORDER BY table_name;

-- 4. Show table structures
DESCRIBE departments;
DESCRIBE students;
DESCRIBE venues;
DESCRIBE events;
DESCRIBE tickets;
DESCRIBE registrations;
DESCRIBE attendance;
DESCRIBE payments;

-- 5. Show primary keys
SELECT 'PRIMARY KEYS' AS constraint_info;
SELECT tc.table_schema, tc.table_name, kc.column_name
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kc
    ON tc.constraint_name = kc.constraint_name
    AND tc.table_schema = kc.table_schema
    AND tc.table_name = kc.table_name
WHERE tc.table_schema = 'college_event_analytics'
  AND tc.constraint_type = 'PRIMARY KEY'
ORDER BY tc.table_name, kc.ordinal_position;

-- 6. Show foreign keys
SELECT 'FOREIGN KEYS' AS constraint_info;
SELECT tc.table_schema,
       tc.table_name,
       kc.column_name,
       kc.referenced_table_schema,
       kc.referenced_table_name,
       kc.referenced_column_name,
       rc.update_rule,
       rc.delete_rule
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kc
    ON tc.constraint_name = kc.constraint_name
    AND tc.table_schema = kc.table_schema
    AND tc.table_name = kc.table_name
JOIN information_schema.referential_constraints rc
    ON tc.constraint_name = rc.constraint_name
    AND tc.table_schema = rc.constraint_schema
    AND tc.table_name = rc.table_name
WHERE tc.table_schema = 'college_event_analytics'
  AND tc.constraint_type = 'FOREIGN KEY'
ORDER BY tc.table_name, kc.ordinal_position;

-- 7. Show unique constraints
SELECT 'UNIQUE CONSTRAINTS' AS constraint_info;
SELECT tc.table_schema, tc.table_name, tc.constraint_name, kc.column_name
FROM information_schema.table_constraints tc
JOIN information_schema.key_column_usage kc
    ON tc.constraint_name = kc.constraint_name
    AND tc.table_schema = kc.table_schema
    AND tc.table_name = kc.table_name
WHERE tc.table_schema = 'college_event_analytics'
  AND tc.constraint_type = 'UNIQUE'
ORDER BY tc.table_name, kc.ordinal_position;

-- 8. Show check constraints
SELECT 'CHECK CONSTRAINTS' AS constraint_info;
SELECT tc.table_schema, tc.table_name, cc.constraint_name, cc.check_clause
FROM information_schema.check_constraints cc
JOIN information_schema.table_constraints tc
    ON cc.constraint_schema = tc.constraint_schema
    AND cc.constraint_name = tc.constraint_name
    AND tc.constraint_type = 'CHECK'
WHERE cc.constraint_schema = 'college_event_analytics'
ORDER BY tc.table_name, cc.constraint_name;

-- 9. Show indexes
SELECT 'INDEXES' AS constraint_info;
SELECT table_name, index_name, column_name, non_unique
FROM information_schema.statistics
WHERE table_schema = 'college_event_analytics'
  AND table_name IN ('departments', 'students', 'venues', 'events', 'tickets', 'registrations', 'attendance', 'payments')
ORDER BY table_name, index_name, seq_in_index;