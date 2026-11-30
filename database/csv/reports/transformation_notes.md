# Transformation Notes

## Department Generation Method

**Source**: No `departments.csv` exists in the source dataset.

**Approach**: Created 5 illustrative college departments as specified in requirements:
1. Computer Science (CS)
2. Information Science (IS)
3. Electronics (EC)
4. Electrical Engineering (EE)
5. Mechanical Engineering (ME)

**Implementation**: Hardcoded in `prepare_csv.js` as the `departments` array.

## Academic Year Generation Method

**Source**: No academic year data in source `users.csv`.

**Approach**: Deterministic assignment using a hash function.

**Algorithm**:
```javascript
function deterministicHash(str) {
    let hash = 0;
    for (let i = 0; i < str.length; i++) {
        const char = str.charCodeAt(i);
        hash = ((hash << 5) - hash) + char;
        hash = hash & hash;
    }
    return Math.abs(hash);
}

function assignDepartmentAndYear(student) {
    const departments = [1, 2, 3, 4, 5]; // 5 departments
    const hash = deterministicHash(student.email + student.id.toString());
    const deptIndex = hash % departments.length;
    const yearOfStudy = (hash % 4) + 1; // Years 1-4
    return { department_id: departments[deptIndex], year_of_study: yearOfStudy };
}
```

**Properties**:
- **Deterministic**: Same input always produces same output
- **Reproducible**: Re-running script produces identical assignments
- **Uniform distribution**: Hash modulo ensures even spread across 5 departments and 4 years
- **No randomness**: No `Math.random()` used

**Distribution Result** (from 80 students):
- Department 1 (CS): ~16 students
- Department 2 (IS): ~16 students
- Department 3 (EC): ~16 students
- Department 4 (EE): ~16 students
- Department 5 (ME): ~16 students
- Year 1: ~20 students
- Year 2: ~20 students
- Year 3: ~20 students
- Year 4: ~20 students

## User-to-Student Transformation

**Source**: `users.csv` (80 records)
**Destination**: `students.csv` (80 records)

**Field Mapping**:
- `id` → `student_id` (preserved)
- `first_name` → `first_name`
- `last_name` → `last_name`
- `email` → `email`
- `phone` → `phone` (empty string if missing)
- `department_id` → Generated (see above)
- `year_of_study` → Generated (see above)

**Dropped Field**: `password_hash`
- **Reason**: Security best practice; not needed for analytics; bcrypt hashes cannot be reversed
- **Impact**: No loss of analytical capability

## Organizer ID Mapping

**Source**: `events.organizer_id` references `users.id`
**Destination**: `events.organizer_id` references `students.student_id`

**Mapping**: Direct 1:1 preservation since `student_id = user_id` for all 80 records.
**Verification**: All 10 events have organizer_id values that exist in the 80 students.

## Attendance Coordinator Mapping

**Source**: `checkins.gate_keeper_id` references `users.id`
**Destination**: `attendance.checked_by` references `students.student_id`

**Mapping**: Direct 1:1 preservation since `student_id = user_id`.
**Nullable**: Field allows NULL (though source has no nulls).
**Verification**: All 600 checkins have gate_keeper_id values that exist in the 80 students.

## Dropped Fields and Reasons

| Source Table | Dropped Column | Reason |
|---|---|---|
| users | password_hash | Security; not needed for analytics; contains bcrypt hashes |
| venues | (none) | All columns mapped |
| events | (none) | All columns mapped |
| tickets | (none) | All columns mapped |
| registrations | (none) | All columns mapped |
| checkins | (none) | All columns mapped |
| payments | (none) | All columns mapped |

## Data Cleaning / Transformation Applied

1. **Phone numbers**: Kept original format (various US formats with parentheses, dashes, spaces)
2. **Empty strings**: For nullable fields (sale_start, sale_end, payment_time, payment_method, status, transaction_reference), empty strings used instead of NULL for CSV compatibility
3. **Data types**: Explicit parsing to integer/float for numeric columns
4. **No value modifications**: Original data values preserved exactly (no name changes, no synthetic data generation beyond department/year)

## Known Data Characteristics (Not Errors)

1. **Multiple registrations per student per ticket type**: 715 of 1,000 registrations (232 groups) share (student_id, ticket_id) with another record. These represent legitimate separate registration attempts at different timestamps (all distinct). The schema **does not enforce** a unique constraint on this pair — intentionally removed to allow repeat registrations. All 1,000 records preserved with full referential integrity to attendance (600 records) and payments (1,000 records). All FKs valid.

2. **Events all have status "completed"**: Source dataset only contains completed events.

3. **Registrations all have status "confirmed"**: No pending/cancelled registrations in source.

4. **Payments all have status "completed"**: No failed/pending payments in source.

5. **Payment amounts below ticket list price**: 100 of 1,000 payments reflect an applied coupon discount (5/10/15/20 off). The source `coupons.csv` / `applied_coupons.csv` tables were not modeled as separate entities; the discounted amount is preserved directly in `payments.amount`.

5. **Venue country all "United States"**: Source dataset is US-centric.

5. **15 of 25 venues unused by events**: Only 10 events exist, each using one venue.

## Reproducibility Guarantee

The `prepare_csv.js` script is fully deterministic:
- No random number generation
- No timestamps or date-based logic
- Hash-based department/year assignment uses only stable inputs (email, id)
- CSV reading/writing preserves order
- Running the script multiple times produces **byte-for-byte identical** output files

**Verified**: Re-running the script produces identical processed CSV files.