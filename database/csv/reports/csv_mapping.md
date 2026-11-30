# CSV to Database Mapping

## Overview
This document maps the 7 source CSV files from the Event Management Sample Database to the 8 destination tables in the College Event Registration & Participation Analytics System.

## Table-by-Table Mapping

### 1. departments (NEW - no source table)
**Destination**: `departments`
**Source**: Generated (5 illustrative college departments)

| Destination Column | Source | Transformation |
|---|---|---|
| department_id | Generated | 1-5 sequential |
| department_name | Generated | College department names |
| department_code | Generated | 2-letter codes |

---

### 2. students ← users.csv
**Destination**: `students`
**Source**: `users.csv` (80 records)

| Destination Column | Source Column | Transformation |
|---|---|---|
| student_id | id | Direct copy (preserve original IDs 1-80) |
| first_name | first_name | Direct copy |
| last_name | last_name | Direct copy |
| email | email | Direct copy |
| phone | phone | Direct copy (empty string if null) |
| department_id | **Generated** | Deterministic hash of email+id → 1-5 |
| year_of_study | **Generated** | Deterministic hash of email+id → 1-4 |

**Dropped**: `password_hash` (security, not needed for analytics)

---

### 3. venues ← venues.csv
**Destination**: `venues`
**Source**: `venues.csv` (25 records)

| Destination Column | Source Column | Transformation |
|---|---|---|
| venue_id | id | Direct copy (preserve original IDs 1-25) |
| name | name | Direct copy |
| address | address | Direct copy |
| capacity | capacity | Direct copy (integer) |
| city | city | Direct copy |
| state | state | Direct copy |
| country | country | Direct copy |
| postal_code | postal_code | Direct copy |

---

### 4. events ← events.csv
**Destination**: `events`
**Source**: `events.csv` (10 records)

| Destination Column | Source Column | Transformation |
|---|---|---|
| event_id | id | Direct copy (preserve original IDs 1-10) |
| title | title | Direct copy; duplicate titles are disambiguated with the event year |
| description | description | Direct copy |
| start_time | start_time | Direct copy (datetime) |
| end_time | end_time | Direct copy (datetime) |
| status | status | Direct copy |
| organizer_id | organizer_id | Direct copy (references users.id → students.student_id) |
| venue_id | venue_id | Direct copy (references venues.id → venues.venue_id) |

**FK Verification**: All organizer_id (1-80) exist in users; all venue_id (1-25) exist in venues.

---

### 5. tickets ← tickets.csv
**Destination**: `tickets`
**Source**: `tickets.csv` (10 records)

| Destination Column | Source Column | Transformation |
|---|---|---|
| ticket_id | id | Direct copy (preserve original IDs 1-10) |
| event_id | event_id | Direct copy (references events.id → events.event_id) |
| name | name | Direct copy |
| price | price | Direct copy (decimal) |
| quantity_available | quantity_available | Direct copy (integer) |
| sale_start | sale_start | Direct copy (datetime, empty if null) |
| sale_end | sale_end | Direct copy (datetime, empty if null) |

**FK Verification**: All event_id (1-10) exist in events.

---

### 6. registrations ← registrations.csv
**Destination**: `registrations`
**Source**: `registrations.csv` (1,000 records)

| Destination Column | Source Column | Transformation |
|---|---|---|
| registration_id | id | Direct copy (preserve original IDs 1-1000) |
| student_id | user_id | Direct copy (references users.id → students.student_id) |
| ticket_id | ticket_id | Direct copy (references tickets.id → tickets.ticket_id) |
| registration_time | registration_time | Direct copy (datetime) |
| status | status | Direct copy |

**FK Verification**: All user_id (1-80) exist in users; all ticket_id (1-10) exist in tickets.

**Note on (student_id, ticket_id) uniqueness**: Source data contains 715 registrations (232 groups) where the same student registered multiple times for the same ticket type at different timestamps. The schema **does not enforce** a unique constraint on this pair — this was intentionally removed to allow legitimate repeat registrations. All 1,000 records preserved with full referential integrity to attendance and payments.

---

### 7. attendance ← checkins.csv
**Destination**: `attendance`
**Source**: `checkins.csv` (600 records)

| Destination Column | Source Column | Transformation |
|---|---|---|
| attendance_id | id | Direct copy (preserve original IDs 1-600) |
| registration_id | registration_id | Direct copy (references registrations.id) |
| checkin_time | checkin_time | Direct copy (datetime) |
| checked_by | gate_keeper_id | Direct copy (references users.id → students.student_id, NULL allowed) |

**FK Verification**: All registration_id exist in registrations; all gate_keeper_id (1-80) exist in users.

---

### 8. payments ← payments.csv
**Destination**: `payments`
**Source**: `payments.csv` (1,000 records)

| Destination Column | Source Column | Transformation |
|---|---|---|
| payment_id | id | Direct copy (preserve original IDs 1-1000) |
| registration_id | registration_id | Direct copy (references registrations.id) |
| amount | amount | Direct copy (decimal) |
| payment_method | payment_method | Direct copy |
| payment_time | payment_time | Direct copy (datetime, empty if null) |
| status | status | Direct copy |
| transaction_reference | transaction_reference | Direct copy (unique) |

**FK Verification**: All registration_id exist in registrations.

---

## Primary & Foreign Key Mapping Summary

| Destination Table | PK Column | FK Columns | Referenced Table |
|---|---|---|---|
| departments | department_id | - | - |
| students | student_id | department_id | departments |
| venues | venue_id | - | - |
| events | event_id | organizer_id, venue_id | students, venues |
| tickets | ticket_id | event_id | events |
| registrations | registration_id | student_id, ticket_id | students, tickets |
| attendance | attendance_id | registration_id, checked_by | registrations, students |
| payments | payment_id | registration_id | registrations |

---

## Recommended Import Order
1. departments (no dependencies)
2. students (depends on departments)
3. venues (no dependencies)
4. events (depends on students, venues)
5. tickets (depends on events)
6. registrations (depends on students, tickets)
7. attendance (depends on registrations, students)
8. payments (depends on registrations)