const express = require('express');
const router = express.Router();
const {
    getTickets,
    getTicketById,
    getTicketsByEvent,
    createTicket,
    updateTicket,
    deleteTicket
} = require('../controllers/ticketController');

router.get('/', getTickets);
router.get('/event/:eventId', getTicketsByEvent);
router.get('/:id', getTicketById);
router.post('/', createTicket);
router.put('/:id', updateTicket);
router.delete('/:id', deleteTicket);

module.exports = router;
