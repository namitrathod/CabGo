const Ride = require('../models/ride.model');
const driverModel = require('../models/driver.model');
const { validationResult } = require('express-validator');
const userModel = require('../models/user.model');
let stripe = null;
try {
  if (process.env.STRIPE_SECRET_KEY) {
    stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);
  }
} catch (e) {}

// Create a new ride request
module.exports.createRide = async (req, res) => {
    try {
        const errors = validationResult(req);
        if (!errors.isEmpty()) {
            return res.status(400).json({ errors: errors.array() });
        }

        const { pickup, destination, vehicleType, fare } = req.body;
        const userId = req.user._id;

        // Generate OTP
        const otp = Math.floor(100000 + Math.random() * 900000).toString();

        const ride = new Ride({
            user: userId,
            pickup,
            destination,
            vehicleType,
            fare,
            otp,
            status: 'requested'
        });

        await ride.save();

        // Emit ride request to all drivers
        const io = req.app.get('io');
        io.emit('new-ride-request', {
            rideId: ride._id,
            pickup: ride.pickup,
            destination: ride.destination,
            vehicleType: ride.vehicleType,
            fare: ride.fare
        });

        res.status(201).json({
            message: 'Ride requested successfully',
            ride
        });

        // Inline minimal dispatch (nearest active driver)
        ;(async () => {
            try {
                const ioRef = req.app.get('io');
                console.log('[DISPATCH] Start', String(ride._id));
                const pickupLat = ride.pickup.coordinates.latitude;
                const pickupLon = ride.pickup.coordinates.longitude;
                const vt = String(ride.vehicleType || '').toLowerCase();
                const types = vt === 'car' ? ['car', 'suv', 'SUV'] : (vt === 'suv' ? ['suv', 'SUV', 'car'] : [ride.vehicleType]);

                // Try Redis GEO first
                let candidates = [];
                try {
                    const redis = require('../redis').getRedis();
                    const key = `drivers:geo:${(vt === 'suv' ? 'suv' : vt === 'car' ? 'car' : (vt || 'car'))}`;
                    // Search within 10km radius, return up to 20
                    const geo = await redis.geosearch(key, 'FROMLONLAT', pickupLon, pickupLat, 'BYRADIUS', 10, 'km', 'WITHCOORD', 'ASC', 'COUNT', 20);
                    if (Array.isArray(geo)) {
                        const ids = geo.map(g => g[0]);
                        candidates = await driverModel.find({ _id: { $in: ids }, status: 'active', 'vehicle.type': { $in: types } }).lean();
                    }
                } catch (_) {}
                if (!candidates.length) {
                    // Fallback to Mongo scan
                    candidates = await driverModel.find({
                        status: 'active',
                        'vehicle.type': { $in: types },
                        'location.latitude': { $ne: null },
                        'location.longitude': { $ne: null },
                    }).lean();
                }
                console.log('[DISPATCH] Candidates', candidates.length);

                if (!candidates.length) {
                    ioRef && ioRef.to(`user-${ride.user}`).emit('no-drivers', { rideId: ride._id });
                    return;
                }

                const toRad = (v) => (v * Math.PI) / 180;
                const haversineKm = (lat1, lon1, lat2, lon2) => {
                    const R = 6371;
                    const dLat = toRad(lat2 - lat1);
                    const dLon = toRad(lon2 - lon1);
                    const a = Math.sin(dLat/2)**2 + Math.cos(toRad(lat1))*Math.cos(toRad(lat2))*Math.sin(dLon/2)**2;
                    return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1-a));
                };

                let best = null;
                for (const d of candidates) {
                    const dist = haversineKm(pickupLat, pickupLon, d.location.latitude, d.location.longitude);
                    if (!best || dist < best.distKm) best = { d, distKm: dist };
                }
                if (!best) return;

                // Offer flow: let driver accept or decline
                const updatedRide = await Ride.findById(ride._id).lean();
                const passenger = await userModel.findById(updatedRide.user).select('fullname').lean();
                ioRef && ioRef.to(`driver-${best.d._id}`).emit('ride-offer', { ride: { ...updatedRide, user: passenger || updatedRide.user } });
            } catch (e) {
                console.error('[DISPATCH] Error', e);
            }
        })();
    } catch (error) {
        console.error('Error creating ride:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

// Get available drivers
module.exports.getAvailableDrivers = async (req, res) => {
    try {
        const { latitude, longitude, vehicleType } = req.query;
        
        const drivers = await driverModel.find({
            status: 'active',
            'vehicle.type': vehicleType,
            location: {
                $near: {
                    $geometry: {
                        type: 'Point',
                        coordinates: [parseFloat(longitude), parseFloat(latitude)]
                    },
                    $maxDistance: 10000 // 10km radius
                }
            }
        }).select('-password');

        res.json({ drivers });
    } catch (error) {
        console.error('Error fetching drivers:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

// Accept ride (driver)
module.exports.acceptRide = async (req, res) => {
    try {
        const { rideId } = req.params;
        const driverId = req.driver._id;

        const ride = await Ride.findById(rideId);
        if (!ride) {
            return res.status(404).json({ message: 'Ride not found' });
        }

        if (ride.status !== 'requested') {
            return res.status(400).json({ message: 'Ride is no longer available' });
        }

        ride.driver = driverId;
        ride.status = 'accepted';
        await ride.save();

        // Update driver status
        await driverModel.findByIdAndUpdate(driverId, { status: 'inactive' });

        // Emit to user
        const io = req.app.get('io');
        io.to(`user-${ride.user}`).emit('ride-accepted', {
            rideId: ride._id,
            driver: req.driver,
            otp: ride.otp
        });

        res.json({
            message: 'Ride accepted successfully',
            ride
        });
    } catch (error) {
        console.error('Error accepting ride:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

// Update ride status
module.exports.updateRideStatus = async (req, res) => {
    try {
        const { rideId } = req.params;
        const { status } = req.body;
        const driverId = req.driver._id;

        const ride = await Ride.findById(rideId);
        if (!ride) {
            return res.status(404).json({ message: 'Ride not found' });
        }

        if (ride.driver.toString() !== driverId.toString()) {
            return res.status(403).json({ message: 'Unauthorized' });
        }

        ride.status = status;
        await ride.save();

        // Emit status update to user
        const io = req.app.get('io');
        io.to(`user-${ride.user}`).emit('ride-status-update', {
            rideId: ride._id,
            status: ride.status,
            driver: req.driver
        });

        // If ride finished or cancelled, set driver active again
        if (['completed', 'cancelled'].includes(ride.status)) {
            try { await driverModel.findByIdAndUpdate(driverId, { status: 'active' }); } catch (_) {}
        }

        res.json({
            message: 'Ride status updated successfully',
            ride
        });
    } catch (error) {
        console.error('Error updating ride status:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

// Get user's current ride
module.exports.getCurrentRide = async (req, res) => {
    try {
        const userId = req.user._id;
        
        const ride = await Ride.findOne({
            user: userId,
            status: { $in: ['requested', 'accepted', 'arrived', 'started'] }
        }).populate('driver', 'fullname vehicle location');

        // also pass dismissed info so client can hide panels
        let dismissed = false;
        try {
            const user = req.user;
            if (user?.dismissedPanels && ride?._id) {
                dismissed = Boolean(user.dismissedPanels.get(ride._id.toString()));
            }
        } catch (_) {}

        res.json({ ride, dismissed });
    } catch (error) {
        console.error('Error fetching current ride:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

// Get driver's current ride
module.exports.getDriverCurrentRide = async (req, res) => {
    try {
        const driverId = req.driver._id;
        
        const ride = await Ride.findOne({
            driver: driverId,
            status: { $in: ['accepted', 'arrived', 'started'] }
        }).populate('user', 'fullname email');

        res.json({ ride });
    } catch (error) {
        console.error('Error fetching driver current ride:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
};

// Create Stripe Checkout session for card payment
module.exports.createCheckoutSession = async (req, res) => {
  try {
    if (!stripe) return res.status(500).json({ message: 'Stripe not configured' });
    const { rideId } = req.params;
    const ride = await Ride.findById(rideId).lean();
    if (!ride) return res.status(404).json({ message: 'Ride not found' });
    const amount = Math.max(1, Math.round((ride.fare || 0) * 100)); // cents, at least 1
    const frontend = process.env.FRONTEND_ORIGIN || 'http://localhost:5173';
    const session = await stripe.checkout.sessions.create({
      mode: 'payment',
      payment_method_types: ['card'],
      line_items: [
        {
          price_data: {
            currency: 'usd',
            product_data: { name: 'Ride payment' },
            unit_amount: amount
          },
          quantity: 1
        }
      ],
      success_url: `${frontend}/payment-success?rideId=${rideId}`,
      cancel_url: `${frontend}/payment-cancel?rideId=${rideId}`
    });
    return res.json({ url: session.url });
  } catch (e) {
    console.error('Stripe session error:', e);
    return res.status(500).json({ message: 'Failed to create checkout session' });
  }
};

// Cancel current ride (user)
module.exports.cancelCurrentRide = async (req, res) => {
    try {
        const userId = req.user._id;

        const ride = await Ride.findOne({
            user: userId,
            status: { $in: ['requested', 'accepted', 'arrived', 'started'] }
        });

        if (!ride) {
            return res.status(404).json({ message: 'No active ride to cancel' });
        }

        ride.status = 'cancelled';
        await ride.save();

        if (ride.driver) {
            try { await driverModel.findByIdAndUpdate(ride.driver, { status: 'active' }); } catch (_) {}
            try {
                const io = req.app.get('io');
                io && io.to(`driver-${ride.driver}`).emit('ride-status-update', { rideId: ride._id, status: 'cancelled' });
            } catch (_) {}
        }

        try {
            await userModel.findByIdAndUpdate(userId, {
                $set: { [`dismissedPanels.${ride._id}`]: 'looking_for_driver' }
            });
        } catch (e) {}

        return res.json({ message: 'Ride cancelled successfully', ride });
    } catch (error) {
        console.error('Error cancelling current ride:', error);
        return res.status(500).json({ message: 'Internal server error' });
    }
};