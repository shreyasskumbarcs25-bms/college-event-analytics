const EVENT_STATUSES = ['planned', 'ongoing', 'completed', 'cancelled'];
const REGISTRATION_STATUSES = ['confirmed', 'pending', 'cancelled'];
const PAYMENT_STATUSES = ['pending', 'completed', 'failed', 'refunded'];
const PAYMENT_METHODS = ['card', 'invoice', 'bank_transfer', 'paypal', 'cash', 'upi', 'other'];

/**
 * Checks if a value is a non-null plain object (not an array).
 */
function isPlainObject(val) {
    return Boolean(val) && typeof val === 'object' && !Array.isArray(val);
}

/**
 * Validates that req.body is a plain object, sending 400 otherwise.
 */
function ensureObjectBody(req, res) {
    if (!isPlainObject(req.body)) {
        res.status(400).json({
            success: false,
            message: 'Validation failed',
            error: 'Request body must be a JSON object'
        });
        return false;
    }
    return true;
}

/**
 * Checks whether a value represents a strict positive integer (> 0).
 * Rejects booleans, floats, empty/whitespace strings, and scientific notation.
 */
function isPositiveInt(val) {
    if (val === undefined || val === null || typeof val === 'boolean') {
        return false;
    }
    const str = String(val).trim();
    if (!/^[1-9]\d*$/.test(str)) {
        return false;
    }
    const num = Number(str);
    return Number.isSafeInteger(num) && num > 0;
}

/**
 * Checks whether a value represents a strict non-negative integer (>= 0).
 */
function isNonNegativeInt(val) {
    if (val === undefined || val === null || typeof val === 'boolean') {
        return false;
    }
    const str = String(val).trim();
    if (!/^(0|[1-9]\d*)$/.test(str)) {
        return false;
    }
    const num = Number(str);
    return Number.isSafeInteger(num) && num >= 0;
}

/**
 * Checks whether a value represents a finite non-negative number (>= 0).
 */
function isNonNegativeNumber(val) {
    if (val === undefined || val === null || typeof val === 'boolean') {
        return false;
    }
    const str = String(val).trim();
    if (str === '') {
        return false;
    }
    const num = Number(str);
    return Number.isFinite(num) && num >= 0;
}

/**
 * Validates a YYYY-MM-DD HH:MM:SS string including actual calendar bounds.
 */
function isValidDateTime(val) {
    if (typeof val !== 'string') {
        return false;
    }
    const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(val);
    if (!match) {
        return false;
    }
    const year = Number(match[1]);
    const month = Number(match[2]);
    const day = Number(match[3]);
    const hour = Number(match[4]);
    const minute = Number(match[5]);
    const second = Number(match[6]);

    if (month < 1 || month > 12 || hour > 23 || minute > 59 || second > 59) {
        return false;
    }

    const parsed = new Date(year, month - 1, day, hour, minute, second);
    return (
        parsed.getFullYear() === year &&
        parsed.getMonth() === month - 1 &&
        parsed.getDate() === day &&
        parsed.getHours() === hour &&
        parsed.getMinutes() === minute &&
        parsed.getSeconds() === second
    );
}

/**
 * Converts a valid YYYY-MM-DD HH:MM:SS string to epoch milliseconds for comparison.
 */
function parseLocalDateTimeMs(val) {
    const match = /^(\d{4})-(\d{2})-(\d{2}) (\d{2}):(\d{2}):(\d{2})$/.exec(val);
    if (!match) {
        return NaN;
    }
    return new Date(
        Number(match[1]),
        Number(match[2]) - 1,
        Number(match[3]),
        Number(match[4]),
        Number(match[5]),
        Number(match[6])
    ).getTime();
}

/**
 * Formats a Date object as local YYYY-MM-DD HH:MM:SS (matching MySQL DATETIME).
 */
function formatLocalDateTime(date = new Date()) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())} ${pad(date.getHours())}:${pad(date.getMinutes())}:${pad(date.getSeconds())}`;
}

function isValidEmail(val) {
    if (typeof val !== 'string') {
        return false;
    }
    const trimmed = val.trim();
    return trimmed.length <= 160 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmed);
}

function isValidPhone(val) {
    if (typeof val !== 'string') {
        return false;
    }
    const trimmed = val.trim();
    return trimmed.length <= 30 && /^[+\d\s().-]{5,30}$/.test(trimmed);
}

/**
 * Validates a route ID parameter and writes a 400 error if invalid.
 * @returns {number|null}
 */
function parseIdParam(rawId, label, res) {
    if (!isPositiveInt(rawId)) {
        res.status(400).json({
            success: false,
            message: `Invalid ${label}`,
            error: 'Validation error'
        });
        return null;
    }
    return Number(String(rawId).trim());
}

/**
 * Sends a standardized 400 validation failure response.
 */
function sendValidationError(res, errors) {
    return res.status(400).json({
        success: false,
        message: 'Validation failed',
        error: errors.join(', ')
    });
}

module.exports = {
    EVENT_STATUSES,
    REGISTRATION_STATUSES,
    PAYMENT_STATUSES,
    PAYMENT_METHODS,
    isPlainObject,
    ensureObjectBody,
    isPositiveInt,
    isNonNegativeInt,
    isNonNegativeNumber,
    isValidDateTime,
    parseLocalDateTimeMs,
    formatLocalDateTime,
    isValidEmail,
    isValidPhone,
    parseIdParam,
    sendValidationError
};
