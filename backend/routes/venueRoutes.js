const express = require('express');
const router = express.Router();
const {
    getVenues,
    getVenueById,
    createVenue,
    updateVenue
} = require('../controllers/venueController');

router.get('/', getVenues);
router.get('/:id', getVenueById);
router.post('/', createVenue);
router.put('/:id', updateVenue);

module.exports = router;