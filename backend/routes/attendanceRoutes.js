const express = require('express');
const router = express.Router();
const {
    getAttendance,
    getAttendanceByRegistration,
    createAttendance,
    deleteAttendance
} = require('../controllers/attendanceController');

router.get('/', getAttendance);
router.get('/registration/:registrationId', getAttendanceByRegistration);
router.post('/', createAttendance);
router.delete('/:id', deleteAttendance);

module.exports = router;