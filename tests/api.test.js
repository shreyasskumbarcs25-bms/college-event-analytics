const { test, before, after } = require('node:test');
const assert = require('node:assert/strict');

const { app } = require('../backend/server');
const {
    isPositiveInt,
    isNonNegativeInt,
    isNonNegativeNumber,
    isValidDateTime,
    isValidEmail,
    isValidPhone,
    parseLocalDateTimeMs
} = require('../backend/utils/validators');

let server;
let baseUrl;

before(async () => {
    await new Promise((resolve) => {
        server = app.listen(0, '127.0.0.1', resolve);
    });
    baseUrl = `http://127.0.0.1:${server.address().port}`;
});

after(async () => {
    await new Promise((resolve) => server.close(resolve));
});

test('GET /api/health reports the backend as running', async () => {
    const response = await fetch(`${baseUrl}/api/health`);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.equal(body.success, true);
    assert.match(body.message, /Backend is running/);
});

test('unknown /api routes return a JSON 404 instead of HTML', async () => {
    const response = await fetch(`${baseUrl}/api/does-not-exist`);
    assert.equal(response.status, 404);
    assert.match(response.headers.get('content-type'), /application\/json/);
    const body = await response.json();
    assert.equal(body.success, false);
    assert.match(body.message, /API endpoint not found/);
});

test('integer validators reject booleans, whitespace, and decimals', () => {
    assert.equal(isPositiveInt('12'), true);
    assert.equal(isPositiveInt(12), true);
    assert.equal(isPositiveInt('0'), false);
    assert.equal(isPositiveInt('-3'), false);
    assert.equal(isPositiveInt('1.5'), false);
    assert.equal(isPositiveInt(true), false);
    assert.equal(isPositiveInt('  '), false);

    assert.equal(isNonNegativeInt('0'), true);
    assert.equal(isNonNegativeInt('42'), true);
    assert.equal(isNonNegativeInt('-1'), false);
    assert.equal(isNonNegativeInt(false), false);

    assert.equal(isNonNegativeNumber('12.5'), true);
    assert.equal(isNonNegativeNumber('0'), true);
    assert.equal(isNonNegativeNumber(' '), false);
    assert.equal(isNonNegativeNumber('abc'), false);
    assert.equal(isNonNegativeNumber(true), false);
});

test('date-time validator rejects impossible calendar dates', () => {
    assert.equal(isValidDateTime('2026-02-28 23:59:59'), true);
    assert.equal(isValidDateTime('2026-02-31 10:00:00'), false);
    assert.equal(isValidDateTime('2026-13-01 10:00:00'), false);
    assert.equal(isValidDateTime('2026-01-01 25:00:00'), false);
    assert.equal(isValidDateTime('2026-01-01T10:00:00'), false);
    assert.equal(parseLocalDateTimeMs('2026-01-02 03:04:05'), new Date(2026, 0, 2, 3, 4, 5).getTime());
});

test('email and phone validators enforce format limits', () => {
    assert.equal(isValidEmail('student@example.com'), true);
    assert.equal(isValidEmail('not-an-email'), false);
    assert.equal(isValidEmail('a@b'), false);

    assert.equal(isValidPhone('+1 (555) 010-2000'), true);
    assert.equal(isValidPhone('12345'), true);
    assert.equal(isValidPhone('abc'), false);
    assert.equal(isValidPhone('1234'), false);
});
