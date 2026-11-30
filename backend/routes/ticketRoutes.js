const express = require('express');
const router = express.Router();
const {
    getTickets,
    getTicketById,
    getTicketsByEvent,
    createTicket
} = require('../controllers/ticketController');

router.get('/', getTickets);
router.get('/:id', getTicketById);
router.get('/event/:eventId', getTicketsByEvent);
router.post('/', createTicket);

module.exports = router;