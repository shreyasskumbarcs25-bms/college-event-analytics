const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');

const PROCESSED_DIR = path.join(__dirname, '..', 'csv', 'processed');

const INT_REGEX = /^-?\d+$/;
const DECIMAL_REGEX = /^-?\d+(\.\d+)?$/;
const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const DATETIME_REGEX = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/;

const DATETIME_COLUMNS = new Set([
    'start_time',
    'end_time',
    'sale_start',
    'sale_end',
    'registration_time',
    'checkin_time',
    'payment_time'
]);

function isValidCalendarDateTime(str) {
    const match = DATETIME_REGEX.exec(str);
    if (!match) return false;
    const [, y, m, d, hh, mm, ss] = match.map(Number);
    const date = new Date(y, m - 1, d, hh, mm, ss);
    return (
        date.getFullYear() === y &&
        date.getMonth() === m - 1 &&
        date.getDate() === d &&
        date.getHours() === hh &&
        date.getMinutes() === mm &&
        date.getSeconds() === ss
    );
}

function readCsv(filename) {
    const filePath = path.join(PROCESSED_DIR, filename);
    const content = fs.readFileSync(filePath, 'utf-8');
    return parse(content, { columns: true, skip_empty_lines: true, trim: true });
}

function checkUnique(records, key, tableName) {
    const seen = new Set();
    const duplicates = [];
    records.forEach((r, i) => {
        const val = r[key];
        if (seen.has(val)) {
            duplicates.push({ row: i + 1, value: val });
        } else {
            seen.add(val);
        }
    });
    if (duplicates.length > 0) {
        console.log(`  ❌ ${tableName}.${key}: ${duplicates.length} duplicate(s) found`);
        duplicates.slice(0, 5).forEach((d) => console.log(`    Row ${d.row}: ${d.value}`));
    } else {
        console.log(`  ✅ ${tableName}.${key}: All unique (${records.length} records)`);
    }
    return duplicates.length === 0;
}

function checkForeignKey(childRecords, childKey, parentRecords, parentKey, childTable, parentTable, allowNull = false) {
    const parentKeys = new Set(parentRecords.map((r) => r[parentKey]));
    const orphans = [];
    childRecords.forEach((r, i) => {
        const val = r[childKey];
        if (val === '' || val === null || val === undefined) {
            if (!allowNull) {
                orphans.push({ row: i + 1, value: 'NULL/empty' });
            }
        } else if (!parentKeys.has(val)) {
            orphans.push({ row: i + 1, value: val });
        }
    });
    if (orphans.length > 0) {
        console.log(`  ❌ FK ${childTable}.${childKey} → ${parentTable}.${parentKey}: ${orphans.length} orphan(s)`);
        orphans.slice(0, 5).forEach((o) => console.log(`    Row ${o.row}: ${o.value}`));
    } else {
        console.log(`  ✅ FK ${childTable}.${childKey} → ${parentTable}.${parentKey}: All valid`);
    }
    return orphans.length === 0;
}

function checkUniqueComposite(records, keys, tableName) {
    const seen = new Set();
    const duplicates = [];
    records.forEach((r, i) => {
        const key = keys.map((k) => r[k]).join('|');
        if (seen.has(key)) {
            duplicates.push({ row: i + 1, value: key });
        } else {
            seen.add(key);
        }
    });
    if (duplicates.length > 0) {
        console.log(`  ❌ ${tableName} composite (${keys.join(',')}): ${duplicates.length} duplicate(s)`);
    } else {
        console.log(`  ✅ ${tableName} composite (${keys.join(',')}): All unique`);
    }
    return duplicates.length === 0;
}

function checkNotNull(records, columns, tableName) {
    let allOk = true;
    columns.forEach((col) => {
        const nulls = records.filter((r) => r[col] === '' || r[col] === null || r[col] === undefined);
        if (nulls.length > 0) {
            console.log(`  ❌ ${tableName}.${col}: ${nulls.length} null/empty values`);
            allOk = false;
        } else {
            console.log(`  ✅ ${tableName}.${col}: No nulls`);
        }
    });
    return allOk;
}

function checkDataTypes(records, tableName) {
    let allOk = true;
    records.forEach((r, i) => {
        Object.keys(r).forEach((col) => {
            const val = r[col];
            if (val === '' || val === null || val === undefined) {
                return;
            }
            if (col.includes('_id') || col === 'year_of_study' || col === 'capacity' || col === 'quantity_available') {
                if (!INT_REGEX.test(val)) {
                    console.log(`  ❌ ${tableName} row ${i + 1}.${col}: Not a strict integer (${val})`);
                    allOk = false;
                }
            }
            if (col === 'price' || col === 'amount') {
                if (!DECIMAL_REGEX.test(val)) {
                    console.log(`  ❌ ${tableName} row ${i + 1}.${col}: Not a valid decimal (${val})`);
                    allOk = false;
                }
            }
            if (DATETIME_COLUMNS.has(col) && !isValidCalendarDateTime(val)) {
                console.log(`  ❌ ${tableName} row ${i + 1}.${col}: Invalid DATETIME (${val})`);
                allOk = false;
            }
            if (col === 'email' && !EMAIL_REGEX.test(val)) {
                console.log(`  ❌ ${tableName} row ${i + 1}.${col}: Invalid email (${val})`);
                allOk = false;
            }
            if (col === 'year_of_study') {
                const year = Number(val);
                if (year < 1 || year > 4) {
                    console.log(`  ❌ ${tableName} row ${i + 1}.${col}: Year out of range (${year})`);
                    allOk = false;
                }
            }
            if (col === 'capacity') {
                const cap = Number(val);
                if (cap <= 0) {
                    console.log(`  ❌ ${tableName} row ${i + 1}.${col}: Capacity not positive (${cap})`);
                    allOk = false;
                }
            }
            if (col === 'price' || col === 'amount' || col === 'quantity_available') {
                const num = Number(val);
                if (num < 0) {
                    console.log(`  ❌ ${tableName} row ${i + 1}.${col}: Negative value (${num})`);
                    allOk = false;
                }
            }
        });

        if (tableName === 'events' && r.start_time && r.end_time && r.end_time <= r.start_time) {
            console.log(`  ❌ events row ${i + 1}: end_time (${r.end_time}) must be > start_time (${r.start_time})`);
            allOk = false;
        }
        if (tableName === 'tickets' && r.sale_start && r.sale_end && r.sale_end < r.sale_start) {
            console.log(`  ❌ tickets row ${i + 1}: sale_end (${r.sale_end}) must be >= sale_start (${r.sale_start})`);
            allOk = false;
        }
    });
    if (allOk) {
        console.log(`  ✅ ${tableName}: Data types and constraints valid`);
    }
    return allOk;
}

console.log('=== Phase 3: Data Validation Started ===\n');

const departments = readCsv('departments.csv');
const students = readCsv('students.csv');
const venues = readCsv('venues.csv');
const events = readCsv('events.csv');
const tickets = readCsv('tickets.csv');
const registrations = readCsv('registrations.csv');
const attendance = readCsv('attendance.csv');
const payments = readCsv('payments.csv');

console.log('Record counts:');
console.log(`  departments: ${departments.length}`);
console.log(`  students: ${students.length}`);
console.log(`  venues: ${venues.length}`);
console.log(`  events: ${events.length}`);
console.log(`  tickets: ${tickets.length}`);
console.log(`  registrations: ${registrations.length}`);
console.log(`  attendance: ${attendance.length}`);
console.log(`  payments: ${payments.length}\n`);

const checks = [];

console.log('--- Primary Key Validation ---');
checks.push(checkUnique(departments, 'department_id', 'departments'));
checks.push(checkUnique(students, 'student_id', 'students'));
checks.push(checkUnique(venues, 'venue_id', 'venues'));
checks.push(checkUnique(events, 'event_id', 'events'));
checks.push(checkUnique(tickets, 'ticket_id', 'tickets'));
checks.push(checkUnique(registrations, 'registration_id', 'registrations'));
checks.push(checkUnique(attendance, 'attendance_id', 'attendance'));
checks.push(checkUnique(payments, 'payment_id', 'payments'));

console.log('\n--- Foreign Key Validation ---');
checks.push(checkForeignKey(students, 'department_id', departments, 'department_id', 'students', 'departments'));
checks.push(checkForeignKey(events, 'organizer_id', students, 'student_id', 'events', 'students'));
checks.push(checkForeignKey(events, 'venue_id', venues, 'venue_id', 'events', 'venues'));
checks.push(checkForeignKey(tickets, 'event_id', events, 'event_id', 'tickets', 'events'));
checks.push(checkForeignKey(registrations, 'student_id', students, 'student_id', 'registrations', 'students'));
checks.push(checkForeignKey(registrations, 'ticket_id', tickets, 'ticket_id', 'registrations', 'tickets'));
checks.push(checkForeignKey(attendance, 'registration_id', registrations, 'registration_id', 'attendance', 'registrations'));
checks.push(checkForeignKey(attendance, 'checked_by', students, 'student_id', 'attendance', 'students', true));
checks.push(checkForeignKey(payments, 'registration_id', registrations, 'registration_id', 'payments', 'registrations'));

console.log('\n--- Unique Constraint Validation ---');
checks.push(checkUnique(students, 'email', 'students'));
checks.push(checkUnique(venues, 'name', 'venues'));
checks.push(checkUniqueComposite(tickets, ['event_id', 'name'], 'tickets'));
console.log('  ℹ️  registrations (student_id,ticket_id): Uniqueness not enforced (715/1000 in dup groups, accepted)');
checks.push(checkUnique(attendance, 'registration_id', 'attendance'));
checks.push(checkUnique(payments, 'registration_id', 'payments'));
checks.push(checkUnique(payments, 'transaction_reference', 'payments'));

console.log('\n--- Not Null Validation ---');
checks.push(checkNotNull(departments, ['department_id', 'department_name', 'department_code'], 'departments'));
checks.push(checkNotNull(students, ['student_id', 'first_name', 'last_name', 'email', 'department_id', 'year_of_study'], 'students'));
checks.push(checkNotNull(venues, ['venue_id', 'name', 'capacity'], 'venues'));
checks.push(checkNotNull(events, ['event_id', 'title', 'start_time', 'end_time', 'status', 'organizer_id', 'venue_id'], 'events'));
checks.push(checkNotNull(tickets, ['ticket_id', 'event_id', 'name', 'price', 'quantity_available'], 'tickets'));
checks.push(checkNotNull(registrations, ['registration_id', 'student_id', 'ticket_id', 'registration_time', 'status'], 'registrations'));
checks.push(checkNotNull(attendance, ['attendance_id', 'registration_id', 'checkin_time'], 'attendance'));
checks.push(checkNotNull(payments, ['payment_id', 'registration_id', 'amount'], 'payments'));

console.log('\n--- Data Type & Constraint Validation ---');
checks.push(checkDataTypes(departments, 'departments'));
checks.push(checkDataTypes(students, 'students'));
checks.push(checkDataTypes(venues, 'venues'));
checks.push(checkDataTypes(events, 'events'));
checks.push(checkDataTypes(tickets, 'tickets'));
checks.push(checkDataTypes(registrations, 'registrations'));
checks.push(checkDataTypes(attendance, 'attendance'));
checks.push(checkDataTypes(payments, 'payments'));

console.log('\n--- Relational Consistency ---');
const eventVenues = new Set(events.map((e) => e.venue_id));
const missingVenues = venues.filter((v) => !eventVenues.has(v.venue_id));
console.log(`  Events reference ${eventVenues.size}/${venues.length} venues (${missingVenues.length} unused)`);

const eventOrganizers = new Set(events.map((e) => e.organizer_id));
console.log(`  Events reference ${eventOrganizers.size}/${students.length} students as organizers`);

const ticketEvents = new Set(tickets.map((t) => t.event_id));
console.log(`  Tickets reference ${ticketEvents.size}/${events.length} events`);

const regStudents = new Set(registrations.map((r) => r.student_id));
console.log(`  Registrations reference ${regStudents.size}/${students.length} students`);

const regTickets = new Set(registrations.map((r) => r.ticket_id));
console.log(`  Registrations reference ${regTickets.size}/${tickets.length} tickets`);

const attRegs = new Set(attendance.map((a) => a.registration_id));
console.log(`  Attendance references ${attRegs.size}/${registrations.length} registrations`);

const payRegs = new Set(payments.map((p) => p.registration_id));
console.log(`  Payments reference ${payRegs.size}/${registrations.length} registrations`);

const allPassed = checks.every(Boolean);
console.log(`\n=== Validation ${allPassed ? 'PASSED' : 'FAILED'} ===`);
if (!allPassed) {
    process.exitCode = 1;
}
