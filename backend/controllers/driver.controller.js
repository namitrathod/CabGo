const BlacklistToken = require('../models/blacklistToken.model');
const driverModel = require('../models/driver.model');
const driverService = require('../services/driver.service');
const { validationResult } = require('express-validator');
const { getRedis } = require('../redis');

module.exports.registerDriver = async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    const { fullname, email, password, vehicle } = req.body;

    const isdriverAlreadyExists = await driverModel.findOne({ email });

    if (isdriverAlreadyExists) {
        return res.status(400).json({ message: 'driver already exists' });
    }

    const hashPassword = await driverModel.hashPassword(password);

    const driver = await driverService.createDriver({
        firstname: fullname.firstname,
        lastname: fullname.lastname,
        email,
        password: hashPassword,
        color: vehicle.color,
        plate: vehicle.plate,
        type: vehicle.type,
        capacity: vehicle.capacity
    });

    const token = driver.generateAuthToken();

    res.status(201).json({ token, driver });
}

module.exports.loginDriver = async (req, res, next) => {
    const errors = validationResult(req);
    if (!errors.isEmpty()) {
        return res.status(400).json({ errors: errors.array() });
    }
    const { email, password } = req.body;

    const driver = await driverModel.findOne({ email }).select('+password');

    if (!driver) {
        return res.status(401).json({ message: 'Invalid email or password' });
    }

    const isMatch = await driver.comparePassword(password);

    if (!isMatch) {
        return res.status(401).json({ message: 'Invalid email or password' });
    }

    const token = driver.generateAuthToken();
    res.cookie('token', token);

    res.status(200).json({ token, driver });
}

module.exports.getProfile = async (req, res, next) => {
    res.status(200).json({ driver: req.driver });
}

module.exports.logoutDriver = async (req, res, next) => {
    const token = req.cookies.token || (req.headers.authorization && req.headers.authorization.split(' ')[1]);
    await BlacklistToken.create({ token });
    res.clearCookie('token');
    res.status(200).json({ message: 'Logout successfully' });
}

module.exports.updateLocation = async (req, res, next) => {
    try {
        const { latitude, longitude } = req.body;
        const driverId = req.driver._id;

        await driverModel.findByIdAndUpdate(driverId, {
            location: {
                latitude: parseFloat(latitude),
                longitude: parseFloat(longitude)
            }
        });

        // Mirror to Redis GEO if driver is active
        try {
            const redis = getRedis();
            const d = await driverModel.findById(driverId).select('status vehicle');
            if (d && d.status === 'active' && latitude && longitude) {
                const key = `drivers:geo:${(d.vehicle?.type || 'car').toLowerCase()}`;
                await redis.geoadd(key, parseFloat(longitude), parseFloat(latitude), String(driverId));
                await redis.set(`driver:status:${driverId}`, 'active', 'EX', 120);
                await redis.set(`driver:lastSeen:${driverId}`, Date.now());
            }
        } catch (_) {}

        // Emit location update
        const io = req.app.get('io');
        io.emit('driver-location', {
            driverId,
            location: { latitude: parseFloat(latitude), longitude: parseFloat(longitude) }
        });

        res.json({ message: 'Location updated successfully' });
    } catch (error) {
        console.error('Error updating location:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
}

module.exports.toggleStatus = async (req, res, next) => {
    try {
        const { status } = req.body;
        const driverId = req.driver._id;

        if (!['active', 'inactive'].includes(status)) {
            return res.status(400).json({ message: 'Invalid status' });
        }

        await driverModel.findByIdAndUpdate(driverId, { status });

        // Remove from GEO when going inactive
        try {
            const redis = require('../redis').getRedis();
            const d = await driverModel.findById(driverId).select('vehicle');
            const key = `drivers:geo:${(d.vehicle?.type || 'car').toLowerCase()}`;
            if (status === 'inactive') {
                await redis.zrem(key, String(driverId));
                await redis.set(`driver:status:${driverId}`, 'inactive', 'EX', 120);
            }
        } catch (_) {}

        res.json({ 
            message: `Driver status updated to ${status}`,
            status 
        });
    } catch (error) {
        console.error('Error updating status:', error);
        res.status(500).json({ message: 'Internal server error' });
    }
}