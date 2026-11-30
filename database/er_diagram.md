# Entity Relationship Diagram

Below is the ER diagram for the College Event Registration & Participation Analytics System database.

```mermaid
erDiagram
    departments ||--o{ students : "1 : N"
    students ||--o{ events : "1 : N (organizer)"
    venues ||--o{ events : "1 : N"
    events ||--o{ tickets : "1 : N"
    students ||--o{ registrations : "1 : N"
    tickets ||--o{ registrations : "1 : N"
    registrations ||--o| attendance : "1 : 0..1"
    registrations ||--o| payments : "1 : 0..1"

    departments {
        INT department_id PK
        VARCHAR(100) department_name UK
        VARCHAR(12) department_code UK
    }

    students {
        INT student_id PK
        VARCHAR(80) first_name
        VARCHAR(80) last_name
        VARCHAR(160) email UK
        VARCHAR(30) phone
        INT department_id FK
        TINYINT UNSIGNED year_of_study
    }

    venues {
        INT venue_id PK
        VARCHAR(120) name UK
        VARCHAR(200) address
        INT capacity
        VARCHAR(80) city
        VARCHAR(80) state
        VARCHAR(80) country
        VARCHAR(20) postal_code
    }

    events {
        INT event_id PK
        VARCHAR(150) title
        TEXT description
        DATETIME start_time
        DATETIME end_time
        VARCHAR(30) status
        INT organizer_id FK
        INT venue_id FK
    }

    tickets {
        INT ticket_id PK
        INT event_id FK
        VARCHAR(60) name
        DECIMAL(10,2) price
        INT quantity_available
        DATETIME sale_start
        DATETIME sale_end
    }

    registrations {
        INT registration_id PK
        INT student_id FK
        INT ticket_id FK
        DATETIME registration_time
        VARCHAR(30) status
    }

    attendance {
        INT attendance_id PK
        INT registration_id FK, UK
        DATETIME checkin_time
        INT checked_by FK
    }

    payments {
        INT payment_id PK
        INT registration_id FK, UK
        DECIMAL(10,2) amount
        VARCHAR(30) payment_method
        DATETIME payment_time
        VARCHAR(30) status
        VARCHAR(100) transaction_reference UK
    }
```

## Legend

| Symbol | Meaning |
|---|---|
| `||--o{` | One-to-Many (1:N) |
| `||--o|` | One-to-One (1:1) |
| PK | Primary Key |
| FK | Foreign Key |
| UK | Unique Key |

## Relationships

| From | To | Type | Via |
|---|---|---|---|
| departments | students | 1:N | department_id |
| students | events (as organizer) | 1:N | organizer_id |
| venues | events | 1:N | venue_id |
| events | tickets | 1:N | event_id |
| students | registrations | 1:N | student_id |
| tickets | registrations | 1:N | ticket_id |
| registrations | attendance | 1:0..1 | registration_id |
| registrations | payments | 1:0..1 | registration_id |