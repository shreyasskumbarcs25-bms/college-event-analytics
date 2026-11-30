# College Event Registration & Participation Analytics System

A full-stack web application to manage college events, student registrations, event venues, ticket details, attendance records, and payment information. The system provides analytical insights such as department-wise participation, event popularity, attendance percentages, and revenue analysis.

## Project Overview

This is a DBMS mini-project demonstrating core database concepts through a functional full-stack application:

- **ER Modeling & Relational Design** — 8 normalized tables with proper PK/FK relationships
- **Database Normalization** — 1NF, 2NF, 3NF compliance with documented design decisions
- **SQL Analytics** — JOIN operations, subqueries, aggregate functions, GROUP BY/HAVING, SQL views
- **Full CRUD Operations** — Complete frontend-backend integration with REST APIs
- **Data Pipeline** — CSV dataset download, transformation, validation, and import preparation

## Technology Stack

| Layer | Technology |
|-------|------------|
| **Frontend** | HTML5, CSS3, Vanilla JavaScript (ES6+) |
| **Backend** | Node.js, Express.js (CommonJS) |
| **Database** | MySQL 8.0+ (mysql2 driver) |
| **Configuration** | dotenv |
| **Development** | Nodemon, npm scripts |

## Project Architecture

```
college-event-analytics/
├── frontend/                 # Client-side application
│   ├── index.html           # Single-page dashboard
│   ├── css/
│   │   └── style.css        # Professional admin dashboard styling
│   └── js/
│       ├── config.js        # App configuration (API URL, live mode toggle)
│       ├── api.js           # REST API client with fetch wrapper
│       └── app.js           # Main application logic (routing, UI, forms)
├── backend/                  # Express.js REST API
│   ├── server.js            # Entry point, route registration, middleware
│   ├── config/
│   │   └── db.js            # MySQL connection pool (lazy initialization)
│   ├── controllers/         # 9 controllers (CRUD + analytics)
│   ├── routes/              # 9 route modules
│   ├── middleware/
│   │   └── errorHandler.js  # Centralized error handling
│   └── utils/
│       └── validators.js    # Shared request validation helpers
├── database/                 # Database layer
│   ├── schema.sql           # Complete DDL (8 tables, PK/FK, constraints, indexes)
│   ├── verify_schema.sql    # Verification queries
│   ├── queries.sql          # 32 analytical queries
│   ├── views.sql            # 7 analytical views
│   ├── database_design.md   # Complete design documentation
│   ├── er_diagram.md        # Mermaid ER diagram
│   ├── analytics_documentation.md # Query/view documentation
│   ├── csv_import_guide.md  # MySQL import instructions
│   ├── csv/
│   │   ├── raw/             # Original 1K dataset (33 CSV files)
│   │   ├── processed/       # 8 cleaned CSVs for import
│   │   ├── reports/         # Validation and transformation docs
│   │   └── scripts/         # Node.js preparation/validation scripts
│   └── README.md            # Database setup guide
├── docs/
│   └── system_testing_report.md # Phase 7 QA report
├── tests/
│   └── api.test.js          # node:test unit/integration suite
├── scripts/
│   └── check-syntax.js      # `npm run lint` syntax check
├── package.json
├── package-lock.json
├── .gitignore
├── .env.example
└── README.md
```

## Database Overview

### 8 Core Tables

| Table | Records | Purpose |
|-------|---------|---------|
| `departments` | 5 | College departments (CS, IS, EC, EE, ME) |
| `students` | 80 | Student profiles with department/year |
| `venues` | 25 | Event locations with capacity |
| `events` | 10 | College events with organizer/venue |
| `tickets` | 10 | Ticket categories per event |
| `registrations` | 1,000 | Student-ticket registrations |
| `attendance` | 600 | Check-in records |
| `payments` | 1,000 | Payment transactions |

### Key Relationships

- Department → Students (1:N)
- Student → Events as Organizer (1:N)
- Venue → Events (1:N)
- Event → Tickets (1:N)
- Student → Registrations (1:N)
- Ticket → Registrations (1:N)
- Registration → Attendance (1:0..1)
- Registration → Payment (1:0..1)

**Important:** The `registrations` table allows repeated `(student_id, ticket_id)` combinations (no unique constraint) as the source dataset contains legitimate multiple registration attempts by the same student for the same ticket type at different times.

### Constraints & Indexes

- All PKs: `AUTO_INCREMENT INT`
- FKs: `ON UPDATE RESTRICT ON DELETE RESTRICT`
- Unique constraints on emails, names, codes, transaction references
- CHECK constraints: year 1-4, capacity > 0, price ≥ 0, dates valid
- Additional indexes on FK columns and analytical query columns

## Dataset Information

**Source:** Event Management Sample Database – Version 2, 1K CSV Dataset  
**License:** CC0 1.0 Universal (Public Domain)  
**Download:** https://databasesample.com/datasets/event-management-sample-database  
**Direct ZIP:** https://database-sample-website.s3.eu-north-1.amazonaws.com/datasets/event-management-sample-database/v2/flagship/1k/csv.zip

### Processed Files (8 CSVs)

| File | Records | Source |
|------|---------|--------|
| `departments.csv` | 5 | Generated (5 college departments) |
| `students.csv` | 80 | `users.csv` + generated department/year |
| `venues.csv` | 25 | `venues.csv` (direct mapping) |
| `events.csv` | 10 | `events.csv` (direct mapping) |
| `tickets.csv` | 10 | `tickets.csv` (direct mapping) |
| `registrations.csv` | 1,000 | `registrations.csv` (user_id → student_id) |
| `attendance.csv` | 600 | `checkins.csv` (gate_keeper_id → checked_by) |
| `payments.csv` | 1,000 | `payments.csv` (direct mapping) |

## Installation Instructions

### Prerequisites

1. **Node.js** v18+ from https://nodejs.org/
2. **MySQL Server** 8.0+ from https://mysql.com/
3. **Git** from https://git-scm.com/ (for version control)

### Setup

```bash
# 1. Clone the repository
git clone <repository-url>
cd college-event-analytics

# 2. Install Node.js dependencies
npm install

# 3. Configure environment
cp .env.example .env
# Edit .env with your MySQL credentials

# 4. Set up MySQL database and analytical views
mysql -u root -p < database/schema.sql
mysql -u root -p < database/views.sql
# Optionally verify:
mysql -u root -p < database/verify_schema.sql

# 5. Import processed CSV data (using MySQL Workbench or LOAD DATA INFILE)
# Follow database/csv_import_guide.md for detailed steps

# 6. Start development server
npm run dev

# 7. Open http://localhost:3000
```

### Environment Configuration (`.env`)

```env
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=your_mysql_password
DB_NAME=college_event_analytics
```

## API Overview

### Core CRUD Endpoints

| Resource | Endpoints |
|----------|-----------|
| Departments | `GET /api/departments`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id` |
| Students | `GET /api/students`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id` |
| Venues | `GET /api/venues`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id` |
| Events | `GET /api/events`, `GET /:id`, `POST /`, `PUT /:id`, `DELETE /:id` |
| Tickets | `GET /api/tickets`, `GET /:id`, `GET /event/:eventId`, `POST /`, `PUT /:id`, `DELETE /:id` |
| Registrations | `GET /api/registrations`, `GET /:id`, `GET /event/:eventId`, `GET /student/:studentId`, `POST /`, `PUT /:id`, `DELETE /:id` |
| Attendance | `GET /api/attendance`, `GET /registration/:registrationId`, `POST /`, `PUT /:id`, `DELETE /:id` |
| Payments | `GET /api/payments`, `GET /:id`, `GET /registration/:registrationId`, `POST /`, `PUT /:id`, `DELETE /:id` |

### Analytics Endpoints

| Endpoint | Description |
|----------|-------------|
| `GET /api/analytics/summary` | Total students, departments, events, registrations, attendance, revenue |
| `GET /api/analytics/participation` | Department-wise registration counts |
| `GET /api/analytics/event-popularity` | Events ranked by registration count |
| `GET /api/analytics/attendance` | Event-wise attendance percentages |
| `GET /api/analytics/revenue` | Event-wise revenue from completed payments |
| `GET /api/analytics/payment-methods` | Payment method distribution |

> The same handlers are also mounted at `/api/insights/*`. The frontend uses this alias as a fallback because some browser extensions/ad-blockers abort requests whose URL contains `analytics`.

### Health Endpoints

| Endpoint | Purpose |
|----------|---------|
| `GET /api/health` | Backend server status |
| `GET /api/health/db` | Database connectivity status |

### Response Format

```json
// Success
{
  "success": true,
  "message": "Students retrieved successfully",
  "data": [...]
}

// Error
{
  "success": false,
  "message": "Unable to retrieve students",
  "error": "Database connection unavailable"
}
```

## SQL Analytics & Views

### Analytical Queries (`database/queries.sql`)

32 queries across 4 sections:
1. **Basic JOINs** (6) — Student/department, event/venue, registration chains
2. **Aggregation & GROUP BY** (10) — Department participation, event popularity, attendance %, revenue
3. **Subqueries** (6) — EXISTS/NOT EXISTS, scalar subqueries, derived tables
4. **Advanced Analytics** (10+) — Multi-dept events, zero attendance, trends, top spenders

### SQL Views (`database/views.sql`)

| View | Purpose |
|------|---------|
| `vw_event_participation` | Event registrations, attendance, attendance % |
| `vw_department_participation` | Dept-wise participation rate |
| `vw_event_revenue` | Event revenue with payment status breakdown |
| `vw_event_popularity` | Event popularity + repeat registration rate |
| `vw_student_activity` | Student registrations, attendance, spend |
| `vw_venue_utilization` | Venue events, attendance, capacity utilization % |
| `vw_payment_summary` | Payment method/status breakdown |

## Current Testing Status

| Component | Status | Notes |
|-----------|--------|-------|
| **Frontend** | ✅ Complete | 10-section dashboard (events, tickets, venues, departments, students, registrations, attendance, payments, analytics), modals, responsive |
| **Backend API** | ✅ Complete | Full CRUD + analytics endpoints, shared validators, DB recovery, error handling |
| **Database Schema** | ✅ Complete | 8 tables, PK/FK, CHECK constraints, idempotent indexes |
| **Dataset** | ✅ Complete | 8 CSVs validated (2,730 records), 100% FK integrity, reproducible |
| **SQL Analytics** | ✅ Complete | 32 queries, 7 views, Phase 6 corrections verified |
| **Frontend-Backend** | ✅ Complete | API client matches routes, 503 handling, loading & empty states |
| **Automated Tests** | ✅ Pass | `npm test` (5/5) and `npm run lint` (32 files) |
| **Live MySQL Integration** | ✅ Verified | MySQL 8.0 connected; health, analytics, and CRUD endpoints return HTTP 200 |

### Phase 7 QA Report
Complete system testing report available at `docs/system_testing_report.md` with 189+ checks documented.

## Known Limitations

1. **No authentication system** — Designed as DBMS academic project without auth; add auth/RBAC before public deployment
2. **No payment gateway** — Payments are sample records for analytics only
3. **Client-side list pagination** — Initial list fetches are unbounded; add `LIMIT/OFFSET` endpoints if the dataset grows
4. **Dataset is all-completed** — The source data contains only completed events, registrations, and payments; exercise other statuses by creating or editing records

## Development Workflow

```bash
# Start development server with auto-reload
npm run dev

# Production start (no auto-reload)
npm start

# Run CSV validation
cd database/scripts && node validate_csv.js

# Regenerate processed CSVs from raw source
cd database/scripts && node prepare_csv.js

# Check SQL syntax (requires MySQL)
mysql -u root -p < database/schema.sql
```

## License

This project uses the Event Management Sample Database v2 (CC0 1.0 Public Domain). Project code is for educational/academic purposes.

---

*Built as a DBMS Mini-Project demonstrating relational database design, SQL analytics, and full-stack development.*