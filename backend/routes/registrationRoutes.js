const express = require('express');
const router = express.Router();
const {
    getRegistrations,
    getRegistrationById,
    createRegistration,
    getRegistrationsByEvent,
    getRegistrationsByStudent,
    deleteRegistration
} = require('../controllers/registrationController');

router.get('/', getRegistrations);
router.delete('/:id', deleteRegistration);
router.get('/:id', getRegistrationById);
router.post('/', createRegistration);
router.get('/event/:eventId', getRegistrationsByEvent);
router.get('/student/:studentId', getRegistrationsByStudent);

module.exports = router;