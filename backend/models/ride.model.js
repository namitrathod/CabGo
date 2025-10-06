const mongoose = require('mongoose');

const rideSchema = new mongoose.Schema({
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    driver: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'Driver',
        default: null
    },
    pickup: {
        address: {
            type: String,
            required: true
        },
        coordinates: {
            latitude: {
                type: Number,
                required: true
            },
            longitude: {
                type: Number,
                required: true
            }
        }
    },
    destination: {
        address: {
            type: String,
            required: true
        },
        coordinates: {
            latitude: {
                type: Number,
                required: true
            },
            longitude: {
                type: Number,
                required: true
            }
        }
    },
    status: {
        type: String,
        enum: ['requested', 'accepted', 'arrived', 'started', 'completed', 'cancelled'],
        default: 'requested'
    },
    fare: {
        type: Number,
        required: true
    },
    vehicleType: {
        type: String,
        enum: ['car', 'motorcycle', 'auto'],
        required: true
    },
    otp: {
        type: String,
        default: null
    },
    estimatedTime: {
        type: Number, // in minutes
        default: null
    },
    distance: {
        type: Number, // in km
        default: null
    }
}, {
    timestamps: true
});

const Ride = mongoose.model('Ride', rideSchema);
module.exports = Ride;
