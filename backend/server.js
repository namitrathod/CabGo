const http = require("http")
const app = require("./app")
const { Server } = require("socket.io")
const port = process.env.PORT || 2000

const server = http.createServer(app)
const io = new Server(server, {
  cors: {
    origin: ["http://localhost:5173", process.env.FRONTEND_ORIGIN].filter(Boolean),
    methods: ["GET", "POST"]
  }
})

// Socket.IO connection handling
io.on('connection', (socket) => {
  console.log('User connected:', socket.id)

  // Handle user login
  socket.on('user-login', (userId) => {
    socket.join(`user-${userId}`)
    console.log(`User ${userId} joined room`)
  })

  // Handle driver login
  socket.on('driver-login', (driverId) => {
    socket.join(`driver-${driverId}`)
    console.log(`[SOCKET] Driver ${driverId} joined room driver-${driverId}`)
  })

  // Handle driver location updates
  socket.on('driver-location-update', (data) => {
    socket.broadcast.emit('driver-location', data)
  })

  // Handle ride request
  socket.on('ride-request', (rideData) => {
    socket.broadcast.emit('new-ride-request', rideData)
  })

  // Handle ride acceptance
  socket.on('ride-accepted', (data) => {
    io.to(`user-${data.userId}`).emit('ride-accepted', data)
  })

  // Driver accepts an offer
  socket.on('ride-offer:accept', async (payload) => {
    try {
      const { rideId, driverId } = payload || {};
      if (!rideId || !driverId) return;
      const Ride = require('./models/ride.model');
      const driverModel = require('./models/driver.model');
      const ride = await Ride.findById(rideId);
      if (!ride || ride.status !== 'requested') return;
      await Ride.findByIdAndUpdate(rideId, { driver: driverId, status: 'accepted' });
      await driverModel.findByIdAndUpdate(driverId, { status: 'inactive' });
      const updated = await Ride.findById(rideId).lean();
      const driver = await driverModel.findById(driverId).lean();
      io.to(`user-${ride.user}`).emit('ride-accepted', {
        rideId,
        driver: driver ? { _id: driver._id, fullname: driver.fullname, vehicle: driver.vehicle, location: driver.location } : undefined,
        pickup: updated?.pickup,
        destination: updated?.destination,
        fare: updated?.fare,
        otp: updated?.otp || null,
      });
      // Also notify the driver so UI can transition from offer to active ride
      io.to(`driver-${driverId}`).emit('ride-accepted', { ride: updated });
    } catch (e) {
      console.log('[SOCKET] ride-offer:accept error', e);
    }
  })

  // Driver declines an offer (no-op other than notify user for now)
  socket.on('ride-offer:decline', async (payload) => {
    try {
      const { rideId, driverId } = payload || {};
      if (!rideId || !driverId) return;
      const Ride = require('./models/ride.model');
      const ride = await Ride.findById(rideId).lean();
      if (ride) {
        io.to(`user-${ride.user}`).emit('ride-status-update', { rideId, status: 'searching' });
      }
    } catch (e) {
      console.log('[SOCKET] ride-offer:decline error', e);
    }
  })

  // Handle ride status updates
  socket.on('ride-status-update', (data) => {
    io.to(`user-${data.userId}`).emit('ride-status-update', data)
  })

  socket.on('disconnect', () => {
    console.log('User disconnected:', socket.id)
  })
})

// Make io available to routes
app.set('io', io)

server.listen(port, () => {
  console.log(`server is running on port ${port}`)
})