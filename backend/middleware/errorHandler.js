const { CONNECTION_ERROR_CODES, markDbUnavailable } = require('../config/db');

function errorHandler(err, req, res, next) {
    console.error('Error:', {
        message: err.message,
        code: err.code,
        errno: err.errno,
        sqlState: err.sqlState,
        sqlMessage: err.sqlMessage,
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });

    if (err instanceof SyntaxError && err.status === 400 && 'body' in err) {
        return res.status(400).json({
            success: false,
            message: 'Invalid JSON payload',
            error: 'Malformed request body'
        });
    }

    if (err.code === 'ER_DUP_ENTRY' || err.errno === 1062) {
        return res.status(409).json({
            success: false,
            message: 'Duplicate entry. A record with this value already exists.',
            error: 'Database constraint conflict'
        });
    }

    if (err.code === 'ER_ROW_IS_REFERENCED_2' || err.errno === 1451) {
        return res.status(409).json({
            success: false,
            message: 'Cannot delete or modify record because dependent records exist.',
            error: 'Foreign key constraint conflict'
        });
    }

    if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.errno === 1452) {
        return res.status(400).json({
            success: false,
            message: 'Referenced record does not exist.',
            error: 'Foreign key constraint violation'
        });
    }

    if (err.code === 'ER_CHECK_CONSTRAINT_VIOLATED' || err.errno === 3819) {
        return res.status(400).json({
            success: false,
            message: 'Data violates a database constraint.',
            error: 'Check constraint violation'
        });
    }

    if (
        err.code === 'ER_TRUNCATED_WRONG_VALUE' ||
        err.code === 'ER_TRUNCATED_WRONG_VALUE_FOR_FIELD' ||
        err.code === 'ER_WRONG_VALUE' ||
        err.errno === 1292 ||
        err.errno === 1366
    ) {
        return res.status(400).json({
            success: false,
            message: 'Invalid value or date format provided.',
            error: 'Data validation error'
        });
    }

    if (err.code === 'ER_DATA_TOO_LONG' || err.errno === 1406) {
        return res.status(400).json({
            success: false,
            message: 'Input data exceeds maximum allowed length.',
            error: 'Data validation error'
        });
    }

    if (err.code === 'ER_BAD_NULL_ERROR' || err.errno === 1048) {
        return res.status(400).json({
            success: false,
            message: 'A required field is missing.',
            error: 'Database constraint violation'
        });
    }

    if (CONNECTION_ERROR_CODES.has(err.code)) {
        markDbUnavailable();
        return res.status(503).json({
            success: false,
            message: 'Database connection unavailable. Please try again later.',
            error: 'Service temporarily unavailable'
        });
    }

    if (err.name === 'ValidationError') {
        return res.status(400).json({
            success: false,
            message: err.message,
            error: 'Validation error'
        });
    }

    return res.status(500).json({
        success: false,
        message: 'An internal server error occurred.',
        error: process.env.NODE_ENV === 'development' ? err.message : 'Internal server error'
    });
}

function asyncHandler(fn) {
    return (req, res, next) => {
        Promise.resolve(fn(req, res, next)).catch(next);
    };
}

module.exports = {
    errorHandler,
    asyncHandler
};
