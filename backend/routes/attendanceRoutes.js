const express = require('express');
const router = express.Router();
const {
    getAttendance,
    getAttendanceByRegistration,
    createAttendance,
    updateAttendance,
    deleteAttendance
} = require('../controllers/attendanceController');

router.get('/', getAttendance);
router.get('/registration/:registrationId', getAttendanceByRegistration);
router.post('/', createAttendance);
router.put('/:id', updateAttendance);
router.delete('/:id', deleteAttendance);

module.exports = router;
