const express = require('express');
const router = express.Router();
const {
    getAttendance,
    getAttendanceByRegistration,
    createAttendance
} = require('../controllers/attendanceController');

router.get('/', getAttendance);
router.get('/registration/:registrationId', getAttendanceByRegistration);
router.post('/', createAttendance);

module.exports = router;