const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');
const { stringify } = require('csv-stringify/sync');

const RAW_DIR = path.join(__dirname, '..', 'csv', 'raw', 'source');
const PROCESSED_DIR = path.join(__dirname, '..', 'csv', 'processed');
const REPORTS_DIR = path.join(__dirname, '..', 'csv', 'reports');

function readCsv(filename) {
    const filePath = path.join(RAW_DIR, filename);
    const content = fs.readFileSync(filePath, 'utf-8');
    return parse(content, { columns: true, skip_empty_lines: true, trim: true });
}

function writeCsv(filename, records, columns) {
    const filePath = path.join(PROCESSED_DIR, filename);
    const output = stringify(records, { header: true, columns: columns });
    fs.writeFileSync(filePath, output, 'utf-8');
    console.log(`Written ${records.length} records to ${filename}`);
    return records.length;
}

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
    const departments = [
        { id: 1, name: 'Computer Science', code: 'CS' },
        { id: 2, name: 'Information Science', code: 'IS' },
        { id: 3, name: 'Electronics', code: 'EC' },
        { id: 4, name: 'Electrical Engineering', code: 'EE' },
        { id: 5, name: 'Mechanical Engineering', code: 'ME' }
    ];

    const hash = deterministicHash(student.email + student.id.toString());
    const deptIndex = hash % departments.length;
    const yearOfStudy = (hash % 4) + 1;

    return {
        department_id: departments[deptIndex].id,
        year_of_study: yearOfStudy
    };
}

console.log('=== Phase 3: Data Preparation Started ===\n');

const users = readCsv('users.csv');
const venues = readCsv('venues.csv');
const events = readCsv('events.csv');
const tickets = readCsv('tickets.csv');
const registrations = readCsv('registrations.csv');
const checkins = readCsv('checkins.csv');
const payments = readCsv('payments.csv');

console.log(`Source record counts:`);
console.log(`  users: ${users.length}`);
console.log(`  venues: ${venues.length}`);
console.log(`  events: ${events.length}`);
console.log(`  tickets: ${tickets.length}`);
console.log(`  registrations: ${registrations.length}`);
console.log(`  checkins: ${checkins.length}`);
console.log(`  payments: ${payments.length}\n`);

const departments = [
    { department_id: 1, department_name: 'Computer Science', department_code: 'CS' },
    { department_id: 2, department_name: 'Information Science', department_code: 'IS' },
    { department_id: 3, department_name: 'Electronics', department_code: 'EC' },
    { department_id: 4, department_name: 'Electrical Engineering', department_code: 'EE' },
    { department_id: 5, department_name: 'Mechanical Engineering', department_code: 'ME' }
];

writeCsv('departments.csv', departments, ['department_id', 'department_name', 'department_code']);

const students = users.map(u => {
    const { department_id, year_of_study } = assignDepartmentAndYear(u);
    return {
        student_id: parseInt(u.id),
        first_name: u.first_name,
        last_name: u.last_name,
        email: u.email,
        phone: u.phone || '',
        department_id: department_id,
        year_of_study: year_of_study
    };
});
writeCsv('students.csv', students, ['student_id', 'first_name', 'last_name', 'email', 'phone', 'department_id', 'year_of_study']);

const processedVenues = venues.map(v => ({
    venue_id: parseInt(v.id),
    name: v.name,
    address: v.address || '',
    capacity: parseInt(v.capacity),
    city: v.city || '',
    state: v.state || '',
    country: v.country || '',
    postal_code: v.postal_code || ''
}));
writeCsv('venues.csv', processedVenues, ['venue_id', 'name', 'address', 'capacity', 'city', 'state', 'country', 'postal_code']);

const processedEvents = events.map(e => ({
    event_id: parseInt(e.id),
    title: e.title,
    description: e.description || '',
    start_time: e.start_time,
    end_time: e.end_time,
    status: e.status,
    organizer_id: parseInt(e.organizer_id),
    venue_id: parseInt(e.venue_id)
}));
writeCsv('events.csv', processedEvents, ['event_id', 'title', 'description', 'start_time', 'end_time', 'status', 'organizer_id', 'venue_id']);

const processedTickets = tickets.map(t => ({
    ticket_id: parseInt(t.id),
    event_id: parseInt(t.event_id),
    name: t.name,
    price: parseFloat(t.price),
    quantity_available: parseInt(t.quantity_available),
    sale_start: t.sale_start || '',
    sale_end: t.sale_end || ''
}));
writeCsv('tickets.csv', processedTickets, ['ticket_id', 'event_id', 'name', 'price', 'quantity_available', 'sale_start', 'sale_end']);

const processedRegistrations = registrations.map(r => ({
    registration_id: parseInt(r.id),
    student_id: parseInt(r.user_id),
    ticket_id: parseInt(r.ticket_id),
    registration_time: r.registration_time,
    status: r.status
}));
writeCsv('registrations.csv', processedRegistrations, ['registration_id', 'student_id', 'ticket_id', 'registration_time', 'status']);

const processedAttendance = checkins.map(c => ({
    attendance_id: parseInt(c.id),
    registration_id: parseInt(c.registration_id),
    checkin_time: c.checkin_time,
    checked_by: c.gate_keeper_id ? parseInt(c.gate_keeper_id) : null
}));
writeCsv('attendance.csv', processedAttendance, ['attendance_id', 'registration_id', 'checkin_time', 'checked_by']);

const processedPayments = payments.map(p => ({
    payment_id: parseInt(p.id),
    registration_id: parseInt(p.registration_id),
    amount: parseFloat(p.amount),
    payment_method: p.payment_method || '',
    payment_time: p.payment_time || '',
    status: p.status || '',
    transaction_reference: p.transaction_reference || ''
}));
writeCsv('payments.csv', processedPayments, ['payment_id', 'registration_id', 'amount', 'payment_method', 'payment_time', 'status', 'transaction_reference']);

console.log('\n=== Data Transformation Complete ===');