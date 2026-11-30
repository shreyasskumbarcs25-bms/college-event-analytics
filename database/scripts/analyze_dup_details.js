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

const groups = {};
registrations.forEach((r, i) => {
    const key = `${r.student_id}|${r.ticket_id}`;
    if (!groups[key]) groups[key] = [];
    groups[key].push({ row: i + 1, ...r });
});

const duplicateGroups = Object.entries(groups).filter(([_, v]) => v.length > 1);
console.log(`Total duplicate groups: ${duplicateGroups.length}`);
console.log(`Total duplicate records: ${duplicateGroups.reduce((sum, [_, v]) => sum + v.length, 0)}\n`);

console.log('=== First 10 duplicate groups (full details) ===\n');
duplicateGroups.slice(0, 10).forEach(([key, records]) => {
    console.log(`Group: student_id=${key.split('|')[0]}, ticket_id=${key.split('|')[1]} (${records.length} records)`);
    records.forEach(r => {
        console.log(`  reg_id=${r.registration_id}, time=${r.registration_time}, status=${r.status}`);
    });
    console.log();
});

console.log('=== Attendance references to these duplicate registrations ===\n');
const attendance = readCsv('attendance.csv');
const attRegIds = new Set(attendance.map(a => a.registration_id));
duplicateGroups.slice(0, 5).forEach(([key, records]) => {
    records.forEach(r => {
        const hasAtt = attRegIds.has(r.registration_id);
        console.log(`  reg_id=${r.registration_id}: ${hasAtt ? 'HAS attendance' : 'no attendance'}`);
    });
});

console.log('\n=== Payments references to these duplicate registrations ===\n');
const payments = readCsv('payments.csv');
const payRegIds = new Set(payments.map(p => p.registration_id));
duplicateGroups.slice(0, 5).forEach(([key, records]) => {
    records.forEach(r => {
        const hasPay = payRegIds.has(r.registration_id);
        console.log(`  reg_id=${r.registration_id}: ${hasPay ? 'HAS payment' : 'no payment'}`);
    });
});

console.log('\n=== Distribution of duplicate group sizes ===\n');
const sizeDist = {};
duplicateGroups.forEach(([_, records]) => {
    const size = records.length;
    sizeDist[size] = (sizeDist[size] || 0) + 1;
});
Object.entries(sizeDist).sort((a,b) => a[0]-b[0]).forEach(([size, count]) => {
    console.log(`  ${size} records: ${count} groups`);
});

console.log('\n=== All records in duplicate groups have distinct registration_ids? ===\n');
const allRegIds = duplicateGroups.flatMap(([_, records]) => records.map(r => r.registration_id));
const uniqueRegIds = new Set(allRegIds);
console.log(`Total reg_ids in dup groups: ${allRegIds.length}, Unique: ${uniqueRegIds.size}`);
console.log(uniqueRegIds.size === allRegIds.length ? '✅ All distinct' : '❌ Some duplicates');

console.log('\n=== Timestamps distinct within each group? ===\n');
let allDistinctTimes = true;
duplicateGroups.forEach(([key, records]) => {
    const times = records.map(r => r.registration_time);
    const uniqueTimes = new Set(times);
    if (uniqueTimes.size !== times.length) {
        allDistinctTimes = false;
        console.log(`  ❌ Group ${key}: duplicate timestamps`);
    }
});
console.log(allDistinctTimes ? '✅ All timestamps distinct within groups' : 'Some duplicate timestamps');