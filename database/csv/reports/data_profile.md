# Data Profile Report

## Dataset Source
- **Name**: Event Management Sample Database – Version 2, 1K CSV Dataset
- **Source URL**: https://databasesample.com/datasets/event-management-sample-database
- **Direct Download**: https://database-sample-website.s3.eu-north-1.amazonaws.com/datasets/event-management-sample-database/v2/flagship/1k/csv.zip
- **License**: CC0 1.0 Universal (Public Domain)
- **Dataset Size**: ~73 KB (ZIP), ~402 KB extracted
- **Generated**: Synthetic conference and event-management records

## Source Table Summary

| Table | Records | Columns | Purpose |
|---|---|---|---|
| users.csv | 80 | 6 | User accounts (mapped to students) |
| venues.csv | 25 | 8 | Event locations |
| events.csv | 10 | 8 | Events/conferences |
| tickets.csv | 10 | 7 | Ticket categories per event |
| registrations.csv | 1,000 | 5 | User ticket registrations |
| checkins.csv | 600 | 4 | Attendance check-ins |
| payments.csv | 1,000 | 7 | Payment transactions |

Total source records: ~4,021 across 33 tables (7 used for this project)

## Column Analysis

### users.csv (80 records)
| Column | Type | Nulls | Unique | Notes |
|---|---|---|---|---|
| id | integer | 0 | 80 | Primary key, sequential 1-80 |
| email | string | 0 | 80 | All unique, valid format |
| first_name | string | 0 | - | |
| last_name | string | 0 | - | |
| password_hash | string | 0 | - | Bcrypt hashes, NOT used in our schema |
| phone | string | 0 | - | Various formats, all populated |

### venues.csv (25 records)
| Column | Type | Nulls | Unique | Notes |
|---|---|---|---|---|
| id | integer | 0 | 25 | Primary key, sequential 1-25 |
| address | string | 0 | - | |
| capacity | integer | 0 | - | Range: 1556-6808, all > 0 |
| city | string | 0 | - | |
| country | string | 0 | - | All "United States" |
| name | string | 0 | 25 | All unique venue names |
| postal_code | string | 0 | - | |
| state | string | 0 | - | US state codes |

### events.csv (10 records)
| Column | Type | Nulls | Unique | Notes |
|---|---|---|---|---|
| id | integer | 0 | 10 | Primary key, sequential 1-10 |
| description | string | 0 | - | |
| end_time | datetime | 0 | - | All > start_time |
| organizer_id | integer | 0 | - | References users.id (1-80) |
| start_time | datetime | 0 | - | |
| status | string | 0 | 1 | All "completed" |
| title | string | 0 | 0 | Unique; duplicate source titles disambiguated with the event year in ETL |
| venue_id | integer | 0 | - | References venues.id (1-25) |

### tickets.csv (10 records)
| Column | Type | Nulls | Unique | Notes |
|---|---|---|---|---|
| id | integer | 0 | 10 | Primary key, sequential 1-10 |
| event_id | integer | 0 | - | References events.id, each event has 1 ticket |
| name | string | 0 | - | "General Admission", "VIP", "Early Bird", "Student" |
| price | decimal | 0 | - | Range: 99-599, all >= 0 |
| quantity_available | integer | 0 | - | Range: 352-984, all >= 0 |
| sale_end | datetime | 0 | - | |
| sale_start | datetime | 0 | - | All sale_end >= sale_start |

### registrations.csv (1,000 records)
| Column | Type | Nulls | Unique | Notes |
|---|---|---|---|---|
| id | integer | 0 | 1000 | Primary key, sequential 1-1000 |
| registration_time | datetime | 0 | - | |
| status | string | 0 | 1 | All "confirmed" |
| ticket_id | integer | 0 | - | References tickets.id (1-10) |
| user_id | integer | 0 | - | References users.id (1-80) |

**Key Finding**: 483 duplicate (user_id, ticket_id) combinations - same user registering multiple times for same ticket type.

### checkins.csv (600 records)
| Column | Type | Nulls | Unique | Notes |
|---|---|---|---|---|
| id | integer | 0 | 600 | Primary key, sequential 1-600 |
| checkin_time | datetime | 0 | - | |
| gate_keeper_id | integer | 0 | - | References users.id (1-80) |
| registration_id | integer | 0 | 600 | References registrations.id, all unique |

### payments.csv (1,000 records)
| Column | Type | Nulls | Unique | Notes |
|---|---|---|---|---|
| id | integer | 0 | 1000 | Primary key, sequential 1-1000 |
| amount | decimal | 0 | - | Ticket list price minus any applied coupon discount (5/10/15/20); 100 of 1,000 payments differ from the list price |
| payment_method | string | 0 | 4 | "card", "invoice", "bank_transfer" |
| payment_time | datetime | 0 | - | |
| registration_id | integer | 0 | 1000 | References registrations.id, all unique |
| status | string | 0 | 1 | All "completed" |
| transaction_reference | string | 0 | 1000 | All unique, format "TX-XXXXXXXXXXXX" |

## Data Quality Summary
- **No null values** in any required columns
- **All primary keys** are unique and sequential
- **Foreign key references** are all valid
- **Data types** are consistent
- **One constraint violation**: 483 duplicate (student_id, ticket_id) in registrations (source data characteristic)
- **No duplicate primary keys** in any table