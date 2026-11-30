CREATE DATABASE IF NOT EXISTS college_event_analytics
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_unicode_ci;

USE college_event_analytics;

-- ============================================================
-- TABLE 1: departments
-- Stores college department information.
-- Primary key: department_id
-- ============================================================
CREATE TABLE IF NOT EXISTS departments (
    department_id INT AUTO_INCREMENT PRIMARY KEY,
    department_name VARCHAR(100) NOT NULL UNIQUE,
    department_code VARCHAR(12) NOT NULL UNIQUE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE 2: students
-- Stores student personal and academic information.
-- Primary key: student_id
-- Foreign key: department_id -> departments(department_id)
-- ============================================================
CREATE TABLE IF NOT EXISTS students (
    student_id INT AUTO_INCREMENT PRIMARY KEY,
    first_name VARCHAR(80) NOT NULL,
    last_name VARCHAR(80) NOT NULL,
    email VARCHAR(160) NOT NULL UNIQUE,
    phone VARCHAR(30),
    department_id INT NOT NULL,
    year_of_study TINYINT UNSIGNED NOT NULL,
    CONSTRAINT fk_students_department
        FOREIGN KEY (department_id) REFERENCES departments(department_id)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_student_year
        CHECK (year_of_study BETWEEN 1 AND 4)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE 3: venues
-- Stores event location information.
-- Primary key: venue_id
-- ============================================================
CREATE TABLE IF NOT EXISTS venues (
    venue_id INT AUTO_INCREMENT PRIMARY KEY,
    name VARCHAR(120) NOT NULL UNIQUE,
    address VARCHAR(200),
    capacity INT NOT NULL,
    city VARCHAR(80),
    state VARCHAR(80),
    country VARCHAR(80),
    postal_code VARCHAR(20),
    CONSTRAINT chk_venue_capacity
        CHECK (capacity > 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE 4: events
-- Stores college event information.
-- Primary key: event_id
-- Foreign keys: organizer_id -> students(student_id)
--               venue_id -> venues(venue_id)
-- ============================================================
CREATE TABLE IF NOT EXISTS events (
    event_id INT AUTO_INCREMENT PRIMARY KEY,
    title VARCHAR(150) NOT NULL,
    description TEXT,
    start_time DATETIME NOT NULL,
    end_time DATETIME NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'planned',
    organizer_id INT NOT NULL,
    venue_id INT NOT NULL,
    CONSTRAINT fk_events_organizer
        FOREIGN KEY (organizer_id) REFERENCES students(student_id)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_events_venue
        FOREIGN KEY (venue_id) REFERENCES venues(venue_id)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_event_time
        CHECK (end_time > start_time)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE 5: tickets
-- Stores ticket categories and pricing for events.
-- Primary key: ticket_id
-- Foreign key: event_id -> events(event_id)
-- ============================================================
CREATE TABLE IF NOT EXISTS tickets (
    ticket_id INT AUTO_INCREMENT PRIMARY KEY,
    event_id INT NOT NULL,
    name VARCHAR(60) NOT NULL,
    price DECIMAL(10,2) NOT NULL,
    quantity_available INT NOT NULL,
    sale_start DATETIME,
    sale_end DATETIME,
    CONSTRAINT fk_tickets_event
        FOREIGN KEY (event_id) REFERENCES events(event_id)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT uq_ticket_event_name
        UNIQUE (event_id, name),
    CONSTRAINT chk_ticket_price
        CHECK (price >= 0),
    CONSTRAINT chk_ticket_quantity
        CHECK (quantity_available >= 0),
    CONSTRAINT chk_ticket_sale_range
        CHECK (sale_end IS NULL OR sale_start IS NULL OR sale_end >= sale_start)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE 6: registrations
-- Stores student registrations for event tickets.
-- This is one of the most important tables in the database.
-- Primary key: registration_id
-- Foreign keys: student_id -> students(student_id)
--               ticket_id -> tickets(ticket_id)
-- Note: A student may register multiple times for the same ticket type
--       (e.g., for different event occurrences or retry attempts).
--       Therefore, (student_id, ticket_id) is NOT unique.
-- ============================================================
CREATE TABLE IF NOT EXISTS registrations (
    registration_id INT AUTO_INCREMENT PRIMARY KEY,
    student_id INT NOT NULL,
    ticket_id INT NOT NULL,
    registration_time DATETIME NOT NULL,
    status VARCHAR(30) NOT NULL DEFAULT 'confirmed',
    CONSTRAINT fk_registrations_student
        FOREIGN KEY (student_id) REFERENCES students(student_id)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_registrations_ticket
        FOREIGN KEY (ticket_id) REFERENCES tickets(ticket_id)
        ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE 7: attendance
-- Stores attendance records for registered students.
-- Primary key: attendance_id
-- Foreign keys: registration_id -> registrations(registration_id)
--               checked_by -> students(student_id)
-- ============================================================
CREATE TABLE IF NOT EXISTS attendance (
    attendance_id INT AUTO_INCREMENT PRIMARY KEY,
    registration_id INT NOT NULL UNIQUE,
    checkin_time DATETIME NOT NULL,
    checked_by INT NULL,
    CONSTRAINT fk_attendance_registration
        FOREIGN KEY (registration_id) REFERENCES registrations(registration_id)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT fk_attendance_checked_by
        FOREIGN KEY (checked_by) REFERENCES students(student_id)
        ON UPDATE RESTRICT ON DELETE RESTRICT
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- TABLE 8: payments
-- Stores payment information for registrations.
-- Primary key: payment_id
-- Foreign key: registration_id -> registrations(registration_id)
-- ============================================================
CREATE TABLE IF NOT EXISTS payments (
    payment_id INT AUTO_INCREMENT PRIMARY KEY,
    registration_id INT NOT NULL UNIQUE,
    amount DECIMAL(10,2) NOT NULL,
    payment_method VARCHAR(30),
    payment_time DATETIME,
    status VARCHAR(30),
    transaction_reference VARCHAR(100) UNIQUE,
    CONSTRAINT fk_payments_registration
        FOREIGN KEY (registration_id) REFERENCES registrations(registration_id)
        ON UPDATE RESTRICT ON DELETE RESTRICT,
    CONSTRAINT chk_payment_amount
        CHECK (amount >= 0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ============================================================
-- INDEXES
-- ============================================================

-- Foreign key indexes
CREATE INDEX idx_students_department_id ON students(department_id);
CREATE INDEX idx_events_venue_id ON events(venue_id);
CREATE INDEX idx_events_organizer_id ON events(organizer_id);
CREATE INDEX idx_tickets_event_id ON tickets(event_id);
CREATE INDEX idx_registrations_student_id ON registrations(student_id);
CREATE INDEX idx_registrations_ticket_id ON registrations(ticket_id);

-- Additional useful indexes
CREATE INDEX idx_events_start_time ON events(start_time);
CREATE INDEX idx_registrations_registration_time ON registrations(registration_time);
CREATE INDEX idx_attendance_checkin_time ON attendance(checkin_time);
CREATE INDEX idx_payments_status ON payments(status);