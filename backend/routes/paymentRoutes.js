const express = require('express');
const router = express.Router();
const {
    getPayments,
    getPaymentById,
    getPaymentByRegistration
} = require('../controllers/paymentController');

router.get('/', getPayments);
router.get('/:id', getPaymentById);
router.get('/registration/:registrationId', getPaymentByRegistration);

module.exports = router;