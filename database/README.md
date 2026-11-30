# Database Setup Instructions

This directory contains all MySQL database files for the College Event Registration & Participation Analytics System.

## Files

| File | Purpose |
|---|---|
| `schema.sql` | Creates the `college_event_analytics` database and all 8 tables with keys, constraints and indexes. |
| `verify_schema.sql` | Queries to verify that the database was created correctly. |
| `database_design.md` | Complete documentation of the database schema, normalization and indexing. |
| `er_diagram.md` | Entity-relationship diagram (Mermaid format). |
| `csv/` | Directory for sample data CSV files (used in Phase 3). |

## Prerequisites

1. Install MySQL Server and MySQL Workbench from https://mysql.com/
2. Make sure MySQL Server is running

## How to Execute the Schema

### Option 1: MySQL Workbench (Recommended)

1. Open MySQL Workbench.
2. Connect to your MySQL Server instance.
3. Open the schema.sql file from this directory.
4. Execute the entire script (Ctrl+Shift+Enter).
5. Refresh the schema list to see `college_event_analytics`.

### Option 2: MySQL Command-Line Client

```bash
mysql -u root -p < database/schema.sql
```

Enter your MySQL password when prompted.

### Option 3: Inside MySQL Command-Line

```sql
source database/schema.sql;
```

Use forward slashes for the path (or the full path to your repository's `database/schema.sql`).

## How to Verify the Schema

### Option 1: MySQL Workbench

1. Open verify_schema.sql.
2. Execute it (Ctrl+Shift+Enter).
3. Review the Result Grids for each query.

### Option 2: Command-Line

```bash
mysql -u root -p < database/verify_schema.sql
```

### Option 3: Inside MySQL Command-Line

```sql
USE college_event_analytics;
SHOW TABLES;
DESCRIBE departments;
DESCRIBE students;
DESCRIBE venues;
DESCRIBE events;
DESCRIBE tickets;
DESCRIBE registrations;
DESCRIBE attendance;
DESCRIBE payments;
```

## How to Drop the Database (if needed)

```sql
DROP DATABASE IF EXISTS college_event_analytics;
```

## Expected Output

After executing schema.sql, the database should contain exactly 8 tables:

1. departments
2. students
3. venues
4. events
5. tickets
6. registrations
7. attendance
8. payments

The verify_schema.sql script will confirm:
- Database exists
- All 8 tables are created
- All primary keys and foreign keys are present
- Unique constraints and check constraints are set
- Indexes are created

## Troubleshooting

| Problem | Solution |
|---|---|
| "Access denied" | Check that the MySQL username and password are correct. |
| "Cannot connect to MySQL" | Make sure MySQL Server is running. |
| "Foreign key constraint fails" | Tables must be created in order (schema.sql handles this). Ensure the `college_event_analytics` database was selected. |
| "Table already exists" | Use `CREATE TABLE IF NOT EXISTS` — the script already handles this. |