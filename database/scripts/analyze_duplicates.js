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

const seen = new Map();
const duplicates = [];

registrations.forEach((r, i) => {
    const key = `${r.student_id}|${r.ticket_id}`;
    if (seen.has(key)) {
        duplicates.push({ row: i + 1, key, existing: seen.get(key) });
    } else {
        seen.set(key, i + 1);
    }
});

console.log(`Total registrations: ${registrations.length}`);
console.log(`Unique (student_id, ticket_id) combinations: ${seen.size}`);
console.log(`Duplicates: ${duplicates.length}\n`);

console.log('First 20 duplicates:');
duplicates.slice(0, 20).forEach(d => {
    const reg = registrations[d.row - 1];
    console.log(`  Row ${d.row}: student_id=${reg.student_id}, ticket_id=${reg.ticket_id}, reg_time=${reg.registration_time}`);
});

const dupGroups = {};
duplicates.forEach(d => {
    if (!dupGroups[d.key]) dupGroups[d.key] = [];
    dupGroups[d.key].push(d.row);
});

console.log('\nDuplicate groups (student_id|ticket_id -> rows):');
Object.entries(dupGroups).slice(0, 10).forEach(([key, rows]) => {
    console.log(`  ${key}: rows ${rows.join(', ')}`);
});

const studentTicketCounts = {};
registrations.forEach(r => {
    const key = `${r.student_id}|${r.ticket_id}`;
    studentTicketCounts[key] = (studentTicketCounts[key] || 0) + 1;
});

const multiRegs = Object.entries(studentTicketCounts).filter(([_, count]) => count > 1);
console.log(`\nStudents with multiple registrations for same ticket: ${multiRegs.length}`);

const studentRegCounts = {};
registrations.forEach(r => {
    studentRegCounts[r.student_id] = (studentRegCounts[r.student_id] || 0) + 1;
});
const multiStudentRegs = Object.entries(studentRegCounts).filter(([_, count]) => count > 1);
console.log(`Students with multiple total registrations: ${multiStudentRegs.length}`);

const ticketRegCounts = {};
registrations.forEach(r => {
    ticketRegCounts[r.ticket_id] = (ticketRegCounts[r.ticket_id] || 0) + 1;
});
console.log('\nRegistrations per ticket:');
Object.entries(ticketRegCounts).sort((a,b) => a[0]-b[0]).forEach(([tid, count]) => {
    console.log(`  Ticket ${tid}: ${count} registrations`);
});