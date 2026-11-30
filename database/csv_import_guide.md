# CSV Import Guide for MySQL

## Overview
This guide explains how to import the 8 processed CSV files into the `college_event_analytics` MySQL database using the schema defined in `database/schema.sql`.

## Processed CSV Files

| File | Records | Destination Table | Import Order |
|---|---|---|---|
| departments.csv | 5 | departments | 1 |
| students.csv | 80 | students | 2 |
| venues.csv | 25 | venues | 3 |
| events.csv | 10 | events | 4 |
| tickets.csv | 10 | tickets | 5 |
| registrations.csv | 1,000 | registrations | 6 |
| attendance.csv | 600 | attendance | 7 |
| payments.csv | 1,000 | payments | 8 |

## Column Mappings

### departments.csv → departments
| CSV Column | Table Column | Type |
|---|---|---|
| department_id | department_id | INT PK AI |
| department_name | department_name | VARCHAR(100) UNIQUE |
| department_code | department_code | VARCHAR(12) UNIQUE |

### students.csv → students
| CSV Column | Table Column | Type |
|---|---|---|
| student_id | student_id | INT PK AI |
| first_name | first_name | VARCHAR(80) |
| last_name | last_name | VARCHAR(80) |
| email | email | VARCHAR(160) UNIQUE |
| phone | phone | VARCHAR(30) |
| department_id | department_id | INT FK |
| year_of_study | year_of_study | TINYINT UNSIGNED |

### venues.csv → venues
| CSV Column | Table Column | Type |
|---|---|---|
| venue_id | venue_id | INT PK AI |
| name | name | VARCHAR(120) UNIQUE |
| address | address | VARCHAR(200) |
| capacity | capacity | INT |
| city | city | VARCHAR(80) |
| state | state | VARCHAR(80) |
| country | country | VARCHAR(80) |
| postal_code | postal_code | VARCHAR(20) |

### events.csv → events
| CSV Column | Table Column | Type |
|---|---|---|
| event_id | event_id | INT PK AI |
| title | title | VARCHAR(150) |
| description | description | TEXT |
| start_time | start_time | DATETIME |
| end_time | end_time | DATETIME |
| status | status | VARCHAR(30) |
| organizer_id | organizer_id | INT FK |
| venue_id | venue_id | INT FK |

### tickets.csv → tickets
| CSV Column | Table Column | Type |
|---|---|---|
| ticket_id | ticket_id | INT PK AI |
| event_id | event_id | INT FK |
| name | name | VARCHAR(60) |
| price | price | DECIMAL(10,2) |
| quantity_available | quantity_available | INT |
| sale_start | sale_start | DATETIME |
| sale_end | sale_end | DATETIME |

### registrations.csv → registrations
| CSV Column | Table Column | Type |
|---|---|---|
| registration_id | registration_id | INT PK AI |
| student_id | student_id | INT FK |
| ticket_id | ticket_id | INT FK |
| registration_time | registration_time | DATETIME |
| status | status | VARCHAR(30) |

### attendance.csv → attendance
| CSV Column | Table Column | Type |
|---|---|---|
| attendance_id | attendance_id | INT PK AI |
| registration_id | registration_id | INT FK UNIQUE |
| checkin_time | checkin_time | DATETIME |
| checked_by | checked_by | INT FK NULL |

### payments.csv → payments
| CSV Column | Table Column | Type |
|---|---|---|
| payment_id | payment_id | INT PK AI |
| registration_id | registration_id | INT FK UNIQUE |
| amount | amount | DECIMAL(10,2) |
| payment_method | payment_method | VARCHAR(30) |
| payment_time | payment_time | DATETIME |
| status | status | VARCHAR(30) |
| transaction_reference | transaction_reference | VARCHAR(100) UNIQUE |

## Recommended Import Order

**CRITICAL**: Import in this exact order to satisfy foreign key dependencies:

1. **departments** (no dependencies)
2. **students** (depends on departments)
3. **venues** (no dependencies)
4. **events** (depends on students, venues)
5. **tickets** (depends on events)
6. **registrations** (depends on students, tickets)
7. **attendance** (depends on registrations, students)
8. **payments** (depends on registrations)

## Method 1: MySQL Workbench Table Data Import Wizard (Recommended)

### Steps for each file:
1. Open MySQL Workbench and connect to your server
2. Select the `college_event_analytics` schema
3. Right-click the target table (e.g., `departments`) → **Table Data Import Wizard**
4. **File Selection**: Browse to `database/csv/processed/departments.csv`
5. **Destination**: Confirm target table name
6. **Configuration**:
   - **Encoding**: UTF-8
   - **Columns separated by**: `,` (comma)
   - **Fields optionally enclosed by**: `"` (double quote)
   - **Lines terminated by**: Auto-detect (usually `\n` or `\r\n`)
   - **Skip first row**: ✅ Yes (header row)
7. **Column Mapping**: Verify each CSV column maps to correct table column
8. **Import**: Click **Next** → **Next** → **Finish**

### Repeat for all 8 tables in order.

## Method 2: MySQL Command Line (LOAD DATA INFILE)

### Prerequisites:
- MySQL server must have `local_infile=1` enabled
- Files must be accessible to MySQL server (or use `LOCAL` keyword)

```sql
-- Enable local infile (run once per session)
SET GLOBAL local_infile = 1;

-- Use the database
USE college_event_analytics;

-- Replace <repo_path> with the absolute path to your college-event-analytics folder using forward slashes

-- 1. departments
LOAD DATA LOCAL INFILE '<repo_path>/database/csv/processed/departments.csv'
INTO TABLE departments
CHARACTER SET utf8mb4
FIELDS TERMINATED BY ',' 
OPTIONALLY ENCLOSED BY '"'
LINES TERMINATED BY '\r\n'
IGNORE 1 LINES
(department_id, department_name, department_code);

-- 2. students
LOAD DATA LOCAL INFILE '<repo_path>/database/csv/processed/students.csv'
INTO TABLE students
CHARACTER SET utf8mb4
FIELDS TERMINATED BY ',' 
OPTIONALLY ENCLOSED BY '"'
LINES TERMINATED BY '\r\n'
IGNORE 1 LINES
(student_id, first_name, last_name, email, @phone, department_id, year_of_study)
SET phone = NULLIF(@phone, '');

-- 3. venues
LOAD DATA LOCAL INFILE '<repo_path>/database/csv/processed/venues.csv'
INTO TABLE venues
CHARACTER SET utf8mb4
FIELDS TERMINATED BY ',' 
OPTIONALLY ENCLOSED BY '"'
LINES TERMINATED BY '\r\n'
IGNORE 1 LINES
(venue_id, name, @address, capacity, @city, @state, @country, @postal_code)
SET address = NULLIF(@address, ''),
    city = NULLIF(@city, ''),
    state = NULLIF(@state, ''),
    country = NULLIF(@country, ''),
    postal_code = NULLIF(@postal_code, '');

-- 4. events
LOAD DATA LOCAL INFILE '<repo_path>/database/csv/processed/events.csv'
INTO TABLE events
CHARACTER SET utf8mb4
FIELDS TERMINATED BY ',' 
OPTIONALLY ENCLOSED BY '"'
LINES TERMINATED BY '\r\n'
IGNORE 1 LINES
(event_id, title, @description, start_time, end_time, status, organizer_id, venue_id)
SET description = NULLIF(@description, '');

-- 5. tickets
LOAD DATA LOCAL INFILE '<repo_path>/database/csv/processed/tickets.csv'
INTO TABLE tickets
CHARACTER SET utf8mb4
FIELDS TERMINATED BY ',' 
OPTIONALLY ENCLOSED BY '"'
LINES TERMINATED BY '\r\n'
IGNORE 1 LINES
(ticket_id, event_id, name, price, quantity_available, @sale_start, @sale_end)
SET sale_start = NULLIF(@sale_start, ''),
    sale_end = NULLIF(@sale_end, '');

-- 6. registrations
LOAD DATA LOCAL INFILE '<repo_path>/database/csv/processed/registrations.csv'
INTO TABLE registrations
CHARACTER SET utf8mb4
FIELDS TERMINATED BY ',' 
OPTIONALLY ENCLOSED BY '"'
LINES TERMINATED BY '\r\n'
IGNORE 1 LINES
(registration_id, student_id, ticket_id, registration_time, status);

-- 7. attendance
LOAD DATA LOCAL INFILE '<repo_path>/database/csv/processed/attendance.csv'
INTO TABLE attendance
CHARACTER SET utf8mb4
FIELDS TERMINATED BY ',' 
OPTIONALLY ENCLOSED BY '"'
LINES TERMINATED BY '\r\n'
IGNORE 1 LINES
(attendance_id, registration_id, checkin_time, @checked_by)
SET checked_by = NULLIF(@checked_by, '');

-- 8. payments
LOAD DATA LOCAL INFILE '<repo_path>/database/csv/processed/payments.csv'
INTO TABLE payments
CHARACTER SET utf8mb4
FIELDS TERMINATED BY ',' 
OPTIONALLY ENCLOSED BY '"'
LINES TERMINATED BY '\r\n'
IGNORE 1 LINES
(payment_id, registration_id, amount, @payment_method, @payment_time, @status, @transaction_reference)
SET payment_method = NULLIF(@payment_method, ''),
    payment_time = NULLIF(@payment_time, ''),
    status = NULLIF(@status, ''),
    transaction_reference = NULLIF(@transaction_reference, '');
```

**Note**: Use forward slashes `/` in file paths even on Windows. Adjust path if MySQL server runs on different machine.

**Note on line endings**: The processed CSVs use Windows CRLF (`\r\n`) line endings, and `prepare_csv.js` writes them that way. The `LINES TERMINATED BY '\r\n'` clause prevents a stray carriage return from being appended to the last column of each row (for example `status = 'confirmed\r'`). If you regenerate or convert the CSVs with LF-only line endings, change the clause to `LINES TERMINATED BY '\n'`.

## Method 3: Analytical Views (Optional)

After importing CSV data, apply the SQL views:

```bash
mysql -u root -p college_event_analytics < database/views.sql
```

## Verifying Imported Record Counts

After import, run these queries:

```sql
USE college_event_analytics;

SELECT 'departments' AS table_name, COUNT(*) AS count FROM departments
UNION ALL SELECT 'students', COUNT(*) FROM students
UNION ALL SELECT 'venues', COUNT(*) FROM venues
UNION ALL SELECT 'events', COUNT(*) FROM events
UNION ALL SELECT 'tickets', COUNT(*) FROM tickets
UNION ALL SELECT 'registrations', COUNT(*) FROM registrations
UNION ALL SELECT 'attendance', COUNT(*) FROM attendance
UNION ALL SELECT 'payments', COUNT(*) FROM payments;
```

**Expected Results**:
| Table | Count |
|---|---|
| departments | 5 |
| students | 80 |
| venues | 25 |
| events | 10 |
| tickets | 10 |
| registrations | 1,000 |
| attendance | 600 |
| payments | 1,000 |

## Handling Primary & Foreign Key Dependencies

### Auto-Increment Columns
All tables use `AUTO_INCREMENT` primary keys. The CSV files **include explicit PK values** to preserve referential integrity. MySQL will accept explicit values for auto-increment columns during import.

**Important**: Do NOT omit PK columns from import. The explicit IDs are required for FK relationships.

### Foreign Key Checks
By default, MySQL enforces FK constraints during import. Since we import in dependency order, this works correctly.

If you encounter FK errors:
```sql
-- Temporarily disable (not recommended)
SET FOREIGN_KEY_CHECKS = 0;
-- ... import ...
SET FOREIGN_KEY_CHECKS = 1;
```

**Better approach**: Verify import order and data integrity first.

## Common CSV Import Errors & Solutions

| Error | Cause | Solution |
|---|---|---|
| `ERROR 1062: Duplicate entry` | PK or UK violation | Check for duplicate IDs in CSV; verify import not run twice |
| `ERROR 1452: Cannot add or update child row` | FK violation | Import parent table first; verify referenced IDs exist |
| `ERROR 1265: Data truncated` | Value too long for column | Check VARCHAR lengths; verify CSV encoding |
| `ERROR 1292: Incorrect datetime value` | Invalid date format | Ensure CSV uses `YYYY-MM-DD HH:MM:SS` format |
| `ERROR 1366: Incorrect string value` | Encoding mismatch | Use `CHARACTER SET utf8mb4` in LOAD DATA |
| `ERROR 1148: The used command is not allowed` | local_infile disabled | Run `SET GLOBAL local_infile = 1;` or use Workbench |
| `ERROR 1064: Syntax error` | SQL syntax issue | Check quotes, commas, and line endings in LOAD DATA |

## Special Notes for This Dataset

### 1. Multiple Registrations per Student per Ticket Type
The source data contains 715 registrations (in 232 groups) where the same student registered multiple times for the same ticket type at different timestamps. The schema **does not enforce** a unique constraint on `(student_id, ticket_id)` — this was intentionally removed to allow legitimate repeat registrations.

All 1,000 registration records can be imported without constraint violations. Attendance (600 records) and payments (1,000 records) correctly reference these registration IDs.

### 2. Empty Strings vs NULL
Some nullable columns (`phone`, `description`, `address`, `sale_start`, `sale_end`, `checked_by`, `payment_time`, `transaction_reference`) use empty strings `''` in CSV. Under MySQL 8.0 strict mode (`STRICT_TRANS_TABLES`), `''` is rejected for `INT` and `DATETIME` columns unless converted explicitly using `NULLIF(..., '')` as shown in Method 2 above.

### 3. Date/Time Format
All datetime values in CSV are in `YYYY-MM-DD HH:MM:SS` format (MySQL standard). No conversion needed.

## Quick Verification Script

Run after import to verify everything:

```sql
-- Run verify_schema.sql
SOURCE database/verify_schema.sql;

-- Quick counts
SELECT table_name, table_rows 
FROM information_schema.tables 
WHERE table_schema = 'college_event_analytics'
ORDER BY table_name;
```

## File Locations Reference

```
college-event-analytics/
├── database/
│   ├── schema.sql
│   ├── verify_schema.sql
│   ├── views.sql
│   └── csv/
│       ├── processed/
│       │   ├── departments.csv
│       │   ├── students.csv
│       │   ├── venues.csv
│       │   ├── events.csv
│       │   ├── tickets.csv
│       │   ├── registrations.csv
│       │   ├── attendance.csv
│       │   └── payments.csv
│       └── reports/
│           ├── data_profile.md
│           ├── csv_mapping.md
│           ├── transformation_notes.md
│           └── validation_report.md
```

## Support

If you encounter issues:
1. Check MySQL error log
2. Verify file paths and permissions
3. Ensure MySQL server is running
4. Check `local_infile` setting
5. Verify CSV encoding (UTF-8)