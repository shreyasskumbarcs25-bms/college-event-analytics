const express = require('express');
const router = express.Router();
const {
    getPayments,
    getPaymentById,
    getPaymentByRegistration,
    createPayment,
    updatePayment,
    deletePayment
} = require('../controllers/paymentController');

router.get('/', getPayments);
router.get('/registration/:registrationId', getPaymentByRegistration);
router.get('/:id', getPaymentById);
router.post('/', createPayment);
router.put('/:id', updatePayment);
router.delete('/:id', deletePayment);

module.exports = router;
