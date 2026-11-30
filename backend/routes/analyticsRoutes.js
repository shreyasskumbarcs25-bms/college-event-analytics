const express = require('express');
const router = express.Router();
const {
    getSummary,
    getParticipation,
    getEventPopularity,
    getAttendance,
    getRevenue,
    getPaymentMethods
} = require('../controllers/analyticsController');

router.get('/summary', getSummary);
router.get('/participation', getParticipation);
router.get('/event-popularity', getEventPopularity);
router.get('/attendance', getAttendance);
router.get('/revenue', getRevenue);
router.get('/payment-methods', getPaymentMethods);

module.exports = router;