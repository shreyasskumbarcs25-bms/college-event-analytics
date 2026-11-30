# Database Design Documentation

## Database Name

`college_event_analytics`

## Overview

The database is designed for a College Event Registration & Participation Analytics System. It stores information about college departments, students, event venues, events, ticket categories, student registrations, attendance records and payments.

The design follows the third normal form (3NF) and demonstrates key relational database concepts including primary keys, foreign keys, unique constraints, check constraints, indexes, and referential integrity.

---

## Table 1: departments

**Purpose:** Stores college department information. Each row represents one academic department. This table serves as a reference for the students table to avoid repeating department names.

| Column | Type | Constraints |
|---|---|---|
| department_id | INT | AUTO_INCREMENT, PRIMARY KEY |
| department_name | VARCHAR(100) | NOT NULL, UNIQUE |
| department_code | VARCHAR(12) | NOT NULL, UNIQUE |

**Relationships:**
- One department has many students (1:N).

---

## Table 2: students

**Purpose:** Stores student personal and academic information. Each row represents one student enrolled in a department.

| Column | Type | Constraints |
|---|---|---|
| student_id | INT | AUTO_INCREMENT, PRIMARY KEY |
| first_name | VARCHAR(80) | NOT NULL |
| last_name | VARCHAR(80) | NOT NULL |
| email | VARCHAR(160) | NOT NULL, UNIQUE |
| phone | VARCHAR(30) | |
| department_id | INT | NOT NULL, FOREIGN KEY |
| year_of_study | TINYINT UNSIGNED | NOT NULL, CHECK (1-4) |

**Foreign Keys:**
- `department_id` references `departments(department_id)`.

**Relationships:**
- Many students belong to one department (N:1).
- One student can organize many events (1:N).
- One student can make many registrations (1:N).
- One student can check attendance for many records (1:N).

---

## Table 3: venues

**Purpose:** Stores event location information. Each row represents one venue where events can be held.

| Column | Type | Constraints |
|---|---|---|
| venue_id | INT | AUTO_INCREMENT, PRIMARY KEY |
| name | VARCHAR(120) | NOT NULL, UNIQUE |
| address | VARCHAR(200) | |
| capacity | INT | NOT NULL, CHECK (> 0) |
| city | VARCHAR(80) | |
| state | VARCHAR(80) | |
| country | VARCHAR(80) | |
| postal_code | VARCHAR(20) | |

**Relationships:**
- One venue can host many events (1:N).

---

## Table 4: events

**Purpose:** Stores information about college events such as seminars, workshops, cultural events and technical competitions.

| Column | Type | Constraints |
|---|---|---|
| event_id | INT | AUTO_INCREMENT, PRIMARY KEY |
| title | VARCHAR(150) | NOT NULL |
| description | TEXT | |
| start_time | DATETIME | NOT NULL |
| end_time | DATETIME | NOT NULL |
| status | VARCHAR(30) | NOT NULL, DEFAULT 'planned' |
| organizer_id | INT | NOT NULL, FOREIGN KEY |
| venue_id | INT | NOT NULL, FOREIGN KEY |

**Foreign Keys:**
- `organizer_id` references `students(student_id)`.
- `venue_id` references `venues(venue_id)`.

**Relationships:**
- Many events are organized by one student (N:1).
- Many events take place at one venue (N:1).
- One event can have many ticket categories (1:N).

---

## Table 5: tickets

**Purpose:** Stores ticket categories and pricing for each event. For example, an event may have General Admission, VIP, or Early Bird tickets with different prices.

| Column | Type | Constraints |
|---|---|---|
| ticket_id | INT | AUTO_INCREMENT, PRIMARY KEY |
| event_id | INT | NOT NULL, FOREIGN KEY |
| name | VARCHAR(60) | NOT NULL |
| price | DECIMAL(10,2) | NOT NULL, CHECK (>= 0) |
| quantity_available | INT | NOT NULL, CHECK (>= 0) |
| sale_start | DATETIME | |
| sale_end | DATETIME | |

**Foreign Keys:**
- `event_id` references `events(event_id)`.

**Unique Constraints:**
- `(event_id, name)` — prevents duplicate ticket category names within the same event.

**Relationships:**
- Many tickets belong to one event (N:1).
- One ticket can have many registrations (1:N).

---

## Table 6: registrations

**Purpose:** Records which student registered for which ticket of an event. This is the core transactional table linking students to tickets. The status field tracks whether the registration is confirmed, cancelled, or pending.

| Column | Type | Constraints |
|---|---|---|
| registration_id | INT | AUTO_INCREMENT, PRIMARY KEY |
| student_id | INT | NOT NULL, FOREIGN KEY |
| ticket_id | INT | NOT NULL, FOREIGN KEY |
| registration_time | DATETIME | NOT NULL |
| status | VARCHAR(30) | NOT NULL, DEFAULT 'confirmed' |

**Foreign Keys:**
- `student_id` references `students(student_id)`.
- `ticket_id` references `tickets(ticket_id)`.

**Unique Constraints:**
- None on `(student_id, ticket_id)` — a student may register multiple times for the same ticket type (e.g., for different event occurrences or retry attempts). The `registration_id` remains the sole primary key.

**Relationships:**
- Many registrations belong to one student (N:1).
- Many registrations belong to one ticket (N:1).
- One registration has zero or one attendance record (1:0..1).
- One registration has zero or one payment record (1:0..1).

---

## Table 7: attendance

**Purpose:** Records actual attendance for registered students. Each registration can have at most one attendance record. The checked_by field identifies who recorded the attendance.

| Column | Type | Constraints |
|---|---|---|
| attendance_id | INT | AUTO_INCREMENT, PRIMARY KEY |
| registration_id | INT | NOT NULL, UNIQUE, FOREIGN KEY |
| checkin_time | DATETIME | NOT NULL |
| checked_by | INT | NULL, FOREIGN KEY |

**Foreign Keys:**
- `registration_id` references `registrations(registration_id)`.
- `checked_by` references `students(student_id)`.

**Relationships:**
- One attendance record belongs to one registration (1:1).

---

## Table 8: payments

**Purpose:** Stores payment information associated with event registrations. Each registration can have at most one payment record.

| Column | Type | Constraints |
|---|---|---|
| payment_id | INT | AUTO_INCREMENT, PRIMARY KEY |
| registration_id | INT | NOT NULL, UNIQUE, FOREIGN KEY |
| amount | DECIMAL(10,2) | NOT NULL, CHECK (>= 0) |
| payment_method | VARCHAR(30) | |
| payment_time | DATETIME | |
| status | VARCHAR(30) | |
| transaction_reference | VARCHAR(100) | UNIQUE |

**Foreign Keys:**
- `registration_id` references `registrations(registration_id)`.

**Relationships:**
- One payment record belongs to one registration (1:1).

---

## Entity-Relationship Summary

| Relationship | Type | Cardinality |
|---|---|---|
| Department → Student | One-to-Many | 1:N |
| Student → Event (as organizer) | One-to-Many | 1:N |
| Venue → Event | One-to-Many | 1:N |
| Event → Ticket | One-to-Many | 1:N |
| Student → Registration | One-to-Many | 1:N |
| Ticket → Registration | One-to-Many | 1:N |
| Registration → Attendance | One-to-One (optional) | 1:0..1 |
| Registration → Payment | One-to-One (optional) | 1:0..1 |

---

## Normalization Explanation

### First Normal Form (1NF)

1NF requires that every column contains atomic (single) values and that each row is uniquely identifiable by a primary key.

**How the design satisfies 1NF:**

- Every table has a single-column primary key (e.g., `department_id`, `student_id`).
- Each column stores a single value. For example, `students.first_name` and `students.last_name` are separate columns instead of a single `full_name` column.
- `students.phone` stores one phone number per row. If a student needed multiple phone numbers, a separate table would be required.
- All columns are scalar (single-valued).

### Second Normal Form (2NF)

2NF requires that the table is in 1NF and that every non-key column depends on the entire primary key (no partial dependencies). Since all tables have single-column primary keys, the design automatically satisfies 2NF because there is no composite key to cause partial dependency.

**Example from the schema:**

In the `tickets` table, columns `price`, `quantity_available`, `sale_start` and `sale_end` all depend on the ticket itself (`ticket_id`), not on just the event. If a composite key `(event_id, ticket_id)` were used, the event title would depend only on `event_id` rather than the full composite key — a partial dependency. Since we use a single surrogate primary key, this issue is avoided.

### Third Normal Form (3NF)

3NF requires that the table is in 2NF and that no non-key column is transitively dependent on another non-key column. In other words, every non-key column should depend only on the primary key, not on other non-key columns.

**How the design satisfies 3NF:**

1. **Students table:** Instead of storing `department_name` in every student row (which would depend on `department_id`, not `student_id`), we store `department_id` as a foreign key. The department name is stored only once in the `departments` table. This eliminates transitive dependency and prevents:
   - **Update anomaly:** If a department name changes, it is updated in one place only.
   - **Insertion anomaly:** A new department can exist without any students.
   - **Deletion anomaly:** Removing all students from a department does not erase the department name.
   - **Redundancy:** Department name is not repeated across every student record.

2. **Events table:** Instead of storing `venue_name` and `venue_capacity` directly in the event row, we store `venue_id` as a foreign key to the `venues` table. Venue details like capacity and address are stored once in the `venues` table. This prevents repeated venue data across multiple event rows.

3. **Tickets table:** Rather than storing `event_title` or `event_date` in each ticket row, we store `event_id` as a foreign key. Event details are not repeated for every ticket category.

4. **Registrations table:** Instead of storing `student_name`, `event_title` or `ticket_price` inside the registration record, we use foreign keys pointing to `students`, `tickets` and ultimately `events` through the relationship chain. This avoids duplicating information across multiple registration records.

### Benefits of Normalization

| Before (Unnormalized) | After (3NF) |
|---|---|
| Student name repeated in every registration | Stored once in `students` table |
| Department name repeated for every student | Stored once in `departments` table |
| Venue details repeated for every event | Stored once in `venues` table |
| Event title repeated for every ticket type | Stored once in `events` table |

By following 3NF, the database minimizes data redundancy, prevents update anomalies, maintains referential integrity, and keeps the schema clean and maintainable.

---

## Indexes

Additional indexes (beyond those automatically created by primary key and unique constraints) are created on frequently queried columns:

| Index | Table | Column | Reason |
|---|---|---|---|
| idx_students_department_id | students | department_id | Speeds up queries filtering or joining by department. |
| idx_events_venue_id | events | venue_id | Speeds up venue-to-event joins. |
| idx_events_organizer_id | events | organizer_id | Speeds up queries finding events organized by a student. |
| idx_events_start_time | events | start_time | Speeds up queries sorting or filtering events by date. |
| idx_tickets_event_id | tickets | event_id | Speeds up event-to-ticket joins. |
| idx_registrations_student_id | registrations | student_id | Speeds up queries finding a student's registrations. |
| idx_registrations_ticket_id | registrations | ticket_id | Speeds up ticket-to-registration joins. |
| idx_registrations_registration_time | registrations | registration_time | Speeds up time-based registration queries and trend analysis. |
| idx_attendance_checkin_time | attendance | checkin_time | Speeds up attendance time-based queries. |
| idx_payments_status | payments | status | Speeds up payment status filtering for reports. |

Note: `students.email`, `departments.department_name`, `departments.department_code`, `venues.name`, `tickets(event_id, name)`, `payments.transaction_reference`, `attendance.registration_id`, and `payments.registration_id` already have unique indexes via UNIQUE constraints. (As noted above, `(student_id, ticket_id)` on `registrations` intentionally does not have a unique constraint.)

---

## Referential Integrity

All foreign keys use `ON UPDATE RESTRICT` and `ON DELETE RESTRICT` to prevent accidental deletion or modification of referenced records. This is appropriate for an academic database where historical data should be preserved. For example:

- A department cannot be deleted if it has students.
- A student cannot be deleted if they have organized events or made registrations.
- An event cannot be deleted if tickets have been created for it.
- A ticket cannot be deleted if registrations exist for it.
- A registration cannot be deleted if it has attendance or payment records.