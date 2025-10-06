const express = require('express');
const router = express.Router();
const { body } = require('express-validator');
const rideController = require('../controllers/ride.controller');
const auth = require('../middlewares/auth.middleware');

// User routes
router.post('/request', [
    auth.authenticateUser,
    body('pickup.address').notEmpty().withMessage('Pickup address is required'),
    body('pickup.coordinates.latitude').isNumeric().withMessage('Valid latitude is required'),
    body('pickup.coordinates.longitude').isNumeric().withMessage('Valid longitude is required'),
    body('destination.address').notEmpty().withMessage('Destination address is required'),
    body('destination.coordinates.latitude').isNumeric().withMessage('Valid destination latitude is required'),
    body('destination.coordinates.longitude').isNumeric().withMessage('Valid destination longitude is required'),
    body('vehicleType').isIn(['car', 'motorcycle', 'auto']).withMessage('Invalid vehicle type'),
    body('fare').isNumeric().withMessage('Valid fare is required')
], rideController.createRide);

router.get('/available-drivers', auth.authenticateUser, rideController.getAvailableDrivers);
router.get('/current', auth.authenticateUser, rideController.getCurrentRide);
router.post('/cancel', auth.authenticateUser, rideController.cancelCurrentRide);

// Driver routes
router.post('/:rideId/accept', auth.authenticatedriver, rideController.acceptRide);
router.put('/:rideId/status', [
    auth.authenticatedriver,
    body('status').isIn(['accepted', 'arrived', 'started', 'completed']).withMessage('Invalid status')
], rideController.updateRideStatus);
router.get('/driver/current', auth.authenticatedriver, rideController.getDriverCurrentRide);

// Payment
router.post('/:rideId/checkout', auth.authenticateUser, rideController.createCheckoutSession);

module.exports = router;
