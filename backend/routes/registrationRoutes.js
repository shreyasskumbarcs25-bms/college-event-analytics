const express = require('express');
const router = express.Router();
const {
    getRegistrations,
    getRegistrationById,
    createRegistration,
    updateRegistration,
    getRegistrationsByEvent,
    getRegistrationsByStudent,
    deleteRegistration
} = require('../controllers/registrationController');

router.get('/', getRegistrations);
router.get('/event/:eventId', getRegistrationsByEvent);
router.get('/student/:studentId', getRegistrationsByStudent);
router.get('/:id', getRegistrationById);
router.post('/', createRegistration);
router.put('/:id', updateRegistration);
router.delete('/:id', deleteRegistration);

module.exports = router;
