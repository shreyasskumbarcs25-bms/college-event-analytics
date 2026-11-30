function errorHandler(err, req, res, next) {
    console.error('Error:', {
        message: err.message,
        code: err.code,
        errno: err.errno,
        sqlState: err.sqlState,
        sqlMessage: err.sqlMessage,
        stack: process.env.NODE_ENV === 'development' ? err.stack : undefined
    });

    if (err.code === 'ER_DUP_ENTRY') {
        return res.status(409).json({
            success: false,
            message: 'Duplicate entry. A record with this value already exists.',
            error: 'Database constraint conflict'
        });
    }

    if (err.code === 'ER_NO_REFERENCED_ROW_2' || err.code === 'ER_ROW_IS_REFERENCED_2') {
        return res.status(400).json({
            success: false,
            message: 'Referenced record does not exist or cannot be deleted due to existing references.',
            error: 'Foreign key constraint violation'
        });
    }

    if (err.code === 'ER_DATA_TOO_LONG') {
        return res.status(400).json({
            success: false,
            message: 'Input data exceeds maximum allowed length.',
            error: 'Data validation error'
        });
    }

    if (err.code === 'ER_BAD_NULL_ERROR') {
        return res.status(400).json({
            success: false,
            message: 'A required field is missing.',
            error: 'Database constraint violation'
        });
    }

    if (err.code === 'ECONNREFUSED' || err.code === 'PROTOCOL_CONNECTION_LOST') {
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