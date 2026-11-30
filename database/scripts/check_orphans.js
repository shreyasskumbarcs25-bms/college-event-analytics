const fs = require('fs');
const path = require('path');
const { parse } = require('csv-parse/sync');

const PROCESSED_DIR = path.join(__dirname, '..', 'csv', 'processed');

function readCsv(filename) {
    const filePath = path.join(PROCESSED_DIR, filename);
    const content = fs.readFileSync(filePath, 'utf-8');
    return parse(content, { columns: true, skip_empty_lines: true, trim: true });
}

const registrations = readCsv('registrations.csv');
const attendance = readCsv('attendance.csv');
const payments = readCsv('payments.csv');

const regMap = new Map();
registrations.forEach(r => {
    const key = `${r.student_id}|${r.ticket_id}`;
    const existing = regMap.get(key);
    if (!existing || r.registration_time < existing.registration_time) {
        regMap.set(key, r);
    }
});
const keptRegIds = new Set(Array.from(regMap.values()).map(r => r.registration_id));
console.log(`Kept registration IDs: ${keptRegIds.size}`);

const orphanedAttendance = attendance.filter(a => !keptRegIds.has(a.registration_id));
console.log(`Orphaned attendance records: ${orphanedAttendance.length} / ${attendance.length}`);

const orphanedPayments = payments.filter(p => !keptRegIds.has(p.registration_id));
console.log(`Orphaned payment records: ${orphanedPayments.length} / ${payments.length}`);

if (orphanedAttendance.length > 0) {
    console.log('\nSample orphaned attendance:');
    orphanedAttendance.slice(0, 5).forEach(a => console.log(`  attendance_id=${a.attendance_id}, reg_id=${a.registration_id}`));
}

if (orphanedPayments.length > 0) {
    console.log('\nSample orphaned payments:');
    orphanedPayments.slice(0, 5).forEach(p => console.log(`  payment_id=${p.payment_id}, reg_id=${p.registration_id}`));
}

const allRegIds = new Set(registrations.map(r => r.registration_id));
const removedRegIds = [...allRegIds].filter(id => !keptRegIds.has(id));
console.log(`\nRemoved registration IDs count: ${removedRegIds.length}`);
console.log(`Sample removed: ${removedRegIds.slice(0, 10).join(', ')}`);