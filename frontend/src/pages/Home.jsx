/* eslint-disable no-unused-vars */
// import React from 'react'
import { useEffect, useRef, useState, useContext } from 'react';
import 'remixicon/fonts/remixicon.css';
import logo from '../assets/logo.png'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap';
import { useNavigate } from 'react-router-dom';
import LocationSearchPanel from '../components/LocationSearchPanel';
import VehiclePanel from '../components/VehiclePanel';
import ConfirmRidePanel from "../components/Confirmride";
import LookingForDriver from '../components/LookingForDriver';
import WaitingForDriver from '../components/WaitingForDriver';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useSocket } from '../context/SocketContext';
import UserContext from '../context/UserContext';
import axios from 'axios';
// import ConfirmRidePanel from "../components/ConfirmRidePanel";




function Home() {
  const [pickup, setPickup] = useState('');
  const [destination, setDestination] = useState('');
  const [pickupLocation, setPickupLocation] = useState(null);
  const [destinationLocation, setDestinationLocation] = useState(null);
  const [activeInput, setActiveInput] = useState(null); // 'pickup' or 'destination'
  const [showPickupSearch, setShowPickupSearch] = useState(false);
  const [showDestinationSearch, setShowDestinationSearch] = useState(false);
  const [panelopen, setpanelopen] = useState(false);
  const panelRef = useRef(null)
  const vehilePanelRef = useRef(null);
  const confirmRidePanelRef = useRef(null);
  const panelCloseRef = useRef(null);
  const vehicleFoundRef = useRef(null);
  const waitingForDriverRef = useRef(null);
  const [vehiclePanelOpen, setvehiclePanelOpen] = useState(false);
  const [confirmRidePanel, setConfirmRidePanel] = useState(false);
  const [vehicleFound, setVehicleFound] = useState(false)
  const [waitingForDriver, setWaitingForDriver] = useState(false)
  const [selectedVehicle, setSelectedVehicle] = useState(null);
  const [currentRide, setCurrentRide] = useState(null);
  const [userLocation, setUserLocation] = useState(null);
  const [rideCompleted, setRideCompleted] = useState(false);
  const [driverLiveLocation, setDriverLiveLocation] = useState(null);
  const [showUserMenu, setShowUserMenu] = useState(false);
  
  const { socket } = useSocket();
  const { user } = useContext(UserContext);
  const mapContainerRef = useRef(null);
  const mapRef = useRef(null);
  const driverMarkerRef = useRef(null);
  const navigate = useNavigate();

  const submithandler = (e) => {
    e.preventDefault();
  }

  useGSAP(function () {
    if (panelRef.current) {
      if (panelopen) {
        gsap.to(panelRef.current, { height: '70%' })
        gsap.to(panelCloseRef.current, { opacity: 1 })
      } else {
        gsap.to(panelRef.current, { height: '0%' })
        gsap.to(panelCloseRef.current, { opacity: 0 })
      }
    }
  }, [panelopen])

  useGSAP(function () {
    if (vehiclePanelOpen) {
      gsap.to(vehilePanelRef.current, { 
        translateY: '0%',
        duration: 0.3,
        ease: "power2.out"
      })
    } else {
      gsap.to(vehilePanelRef.current, { 
        translateY: '100%',
        duration: 0.3,
        ease: "power2.in"
      })
    }
  }, [vehiclePanelOpen])


  useGSAP(function () {
    if (confirmRidePanel) {
      gsap.to(confirmRidePanelRef.current, { translateY: '0%' })
    } else {
      gsap.to(confirmRidePanelRef.current, { translateY: '100%' })
    }
  }, [confirmRidePanel])

  useGSAP(function () {
    if (vehicleFound) {
      gsap.to(vehicleFoundRef.current, {
        transform: 'translateY(0)'
      })
    } else {
      gsap.to(vehicleFoundRef.current, {
        transform: 'translateY(100%)'
      })
    }
  }, [vehicleFound])


  useGSAP(function () {
    if (waitingForDriver) {
      gsap.to(waitingForDriverRef.current, {
        transform: 'translateY(0)'
      })
    } else {
      gsap.to(waitingForDriverRef.current, {
        transform: 'translateY(100%)'
      })
    }
  }, [waitingForDriver])

  useEffect(() => {
    if (mapRef.current) return;
    mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN;
    try { if (typeof mapboxgl.setTelemetryDisabled === 'function') { mapboxgl.setTelemetryDisabled(true); } } catch (_) {}
    const defaultCenter = [-74.006, 40.7128];
    mapRef.current = new mapboxgl.Map({
      container: mapContainerRef.current,
      style: 'mapbox://styles/mapbox/streets-v11',
      center: defaultCenter,
      zoom: 12
    });

    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const coords = [pos.coords.longitude, pos.coords.latitude];
          setUserLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
          mapRef.current.setCenter(coords);
          new mapboxgl.Marker().setLngLat(coords).addTo(mapRef.current);
          // Reverse-geocode once to prefill pickup address
          (async () => {
            try {
              const r = await fetch(`https://api.mapbox.com/geocoding/v5/mapbox.places/${coords[0]},${coords[1]}.json?access_token=${import.meta.env.VITE_MAPBOX_TOKEN}&limit=1`);
              const data = await r.json();
              const address = data?.features?.[0]?.place_name;
              if (address) {
                setPickup(address);
                setPickupLocation({ address, coordinates: coords });
              }
            } catch (_) {}
          })();
        },
        () => {}
      );
    }

    return () => {
      if (mapRef.current) {
        mapRef.current.remove();
        mapRef.current = null;
      }
    };
  }, []);

  // Draw/update driver marker for user
  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    if (!driverLiveLocation) {
      if (driverMarkerRef.current) {
        driverMarkerRef.current.remove();
        driverMarkerRef.current = null;
      }
      return;
    }
    const lngLat = [driverLiveLocation.longitude, driverLiveLocation.latitude];
    if (driverMarkerRef.current) driverMarkerRef.current.remove();
    driverMarkerRef.current = new mapboxgl.Marker({ color: '#111' })
      .setLngLat(lngLat)
      .addTo(map);
  }, [driverLiveLocation]);

  // Socket.IO event listeners
  useEffect(() => {
    if (!socket || !user) return;

    // Join user room
    socket.emit('user-login', user._id);

    // Listen for ride acceptance
    socket.on('ride-accepted', (data) => {
        setCurrentRide(data);
      setVehicleFound(false);
      setWaitingForDriver(true);
      try {
        if (data?.rideId) {
          localStorage.setItem('lastRideId', data.rideId);
        }
        localStorage.removeItem('suppressLFDR');
        // store pickup and last driver location to help Riding page draw route
        if (data?.pickup?.coordinates) {
          localStorage.setItem('lastPickup', JSON.stringify({
            longitude: data.pickup.coordinates.longitude,
            latitude: data.pickup.coordinates.latitude
          }))
          localStorage.setItem('lastPickupAddress', data.pickup.address || '')
        }
        if (data?.destination?.coordinates) {
          localStorage.setItem('lastDestination', JSON.stringify({
            longitude: data.destination.coordinates.longitude,
            latitude: data.destination.coordinates.latitude
          }))
          localStorage.setItem('lastDestinationAddress', data.destination.address || '')
        }
        if (data?.driver?.location) {
          localStorage.setItem('lastDriverLoc', JSON.stringify(data.driver.location))
        }
        if (data?.driver) {
          localStorage.setItem('lastDriver', JSON.stringify(data.driver))
        }
        if (data?.fare) {
          localStorage.setItem('lastFare', String(data.fare))
        }
        // route phase: show driver -> pickup initially
        localStorage.setItem('routePhase', 'to-pickup')
      } catch (_) {}
        // Navigate to full-page riding view
        navigate('/riding')
    });

    // Listen for ride status updates
    socket.on('ride-status-update', (data) => {
      setCurrentRide(prev => ({ ...prev, ...data }));
      try {
        if (data?.status === 'cancelled') {
          if (data?.rideId) localStorage.setItem('cancelledRideId', data.rideId);
          setVehicleFound(false);
          setWaitingForDriver(false);
        } else if (data?.status === 'completed') {
          setRideCompleted(true);
          setVehicleFound(false);
          setWaitingForDriver(false);
        } else if (data?.status === 'started') {
          try { localStorage.setItem('routePhase', 'to-destination'); } catch (_) {}
          navigate('/riding');
        }
      } catch (_) {}
    });

    // Driver live location
    socket.on('driver-location', (payload) => {
      try {
        if (!payload?.driverId) return;
        setDriverLiveLocation(payload.location);
      } catch (_) {}
    });

    return () => {
      socket.off('ride-accepted');
      socket.off('ride-status-update');
      socket.off('driver-location');
    };
  }, [socket, user]);

  // Check for existing ride on mount
  useEffect(() => {
    const checkCurrentRide = async () => {
      try {
        const token = localStorage.getItem('token');
        const response = await axios.get(`${import.meta.env.VITE_BASE_URL}/rides/current`, {
          headers: { Authorization: `Bearer ${token}` }
        });
        const cancelledRideId = localStorage.getItem('cancelledRideId');
        if (response.data.ride) {
          const ride = response.data.ride;
          setCurrentRide(ride);
          // If this is a new/different active ride, clear any local suppress flag
          if (ride._id !== localStorage.getItem('cancelledRideId')) {
            try { localStorage.removeItem('suppressLFDR'); } catch (_) {}
          }
          // Sync UI state from backend ride so panels show accurate info after reload
          try {
            if (ride.pickup?.address) {
              setPickup(ride.pickup.address);
              setPickupLocation({
                address: ride.pickup.address,
                coordinates: [ride.pickup.coordinates.longitude, ride.pickup.coordinates.latitude]
              });
            }
            if (ride.destination?.address) {
              setDestination(ride.destination.address);
              setDestinationLocation({
                address: ride.destination.address,
                coordinates: [ride.destination.coordinates.longitude, ride.destination.coordinates.latitude]
              });
            }
            if (ride.fare || ride.vehicleType) {
              setSelectedVehicle(prev => ({
                ...(prev || {}),
                type: ride.vehicleType || (prev && prev.type) || 'car',
                fare: ride.fare || (prev && prev.fare) || 20
              }));
            }
          } catch (_) {}
          const suppressLocal = localStorage.getItem('suppressLFDR') === 'true';
          if (response.data.dismissed || suppressLocal || (cancelledRideId && cancelledRideId === ride._id)) {
            setVehicleFound(false);
            setWaitingForDriver(false);
          } else {
            if (ride.status === 'requested') {
              setVehicleFound(true);
            } else {
              setWaitingForDriver(true);
            }
          }
        } else {
          // No active ride found
          if (cancelledRideId) {
            setVehicleFound(false);
            setWaitingForDriver(false);
          }
        }
      } catch (error) {
        console.error('Error checking current ride:', error);
      }
    };

    if (user) {
      checkCurrentRide();
    }
  }, [user]);

  const handleVehicleSelect = (vehicle) => {
    setSelectedVehicle(vehicle);
    setConfirmRidePanel(true);
  };

  const handleLocationSelect = (location, type) => {
    if (type === 'pickup') {
      setPickup(location.address);
      setPickupLocation(location);
      setShowPickupSearch(false);
    } else {
      setDestination(location.address);
      setDestinationLocation(location);
      setShowDestinationSearch(false);
    }
    setActiveInput(null);
  };

  const handlePickupClick = () => {
    setShowPickupSearch(true);
    setShowDestinationSearch(false);
    setActiveInput('pickup');
  };

  const handleDestinationClick = () => {
    setShowDestinationSearch(true);
    setShowPickupSearch(false);
    setActiveInput('destination');
  };

  // Add default addresses for testing
  const addTestAddresses = () => {
    setPickup('2305 Bay Area Boulevard, Houston, Texas 77058, United States');
    setDestination('Pasadena, Texas, United States');
    setPickupLocation({
      address: '2305 Bay Area Boulevard, Houston, Texas 77058, United States',
      coordinates: [-95.1234, 29.5678]
    });
    setDestinationLocation({
      address: 'Pasadena, Texas, United States',
      coordinates: [-95.2345, 29.6789]
    });
  };

  const handleRideRequest = async () => {
    try {
      const token = localStorage.getItem('token');
      const rideData = {
        pickup: {
          address: pickup,
          coordinates: {
            latitude: pickupLocation?.coordinates[1] || userLocation?.latitude || 40.7128,
            longitude: pickupLocation?.coordinates[0] || userLocation?.longitude || -74.006
          }
        },
        destination: {
          address: destination,
          coordinates: {
            latitude: destinationLocation?.coordinates[1] || 40.7589,
            longitude: destinationLocation?.coordinates[0] || -73.9851
          }
        },
        vehicleType: selectedVehicle?.type || 'car',
        fare: selectedVehicle?.fare || 20
      };

      const response = await axios.post(`${import.meta.env.VITE_BASE_URL}/rides/request`, rideData, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (response.status === 201) {
        setCurrentRide(response.data.ride);
        setConfirmRidePanel(false);
        setVehicleFound(true);
        try {
          localStorage.setItem('activeRideId', response.data.ride._id);
          localStorage.removeItem('cancelledRideId');
          localStorage.removeItem('suppressLFDR');
        } catch (_) {}
      }
    } catch (error) {
      console.error('Error requesting ride:', error);
    }
  };

  const cancelRide = async () => {
    // Confirm dialog
    const confirmed = window.confirm('Are you sure you want to cancel the ride? A cancellation fee may be charged.');
    if (!confirmed) return;
    try {
      const token = localStorage.getItem('token');
      const res = await axios.post(`${import.meta.env.VITE_BASE_URL}/rides/cancel`, {}, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (res.status === 200) {
        setCurrentRide(null);
        setVehicleFound(false);
        setWaitingForDriver(false);
        setConfirmRidePanel(false);
        try {
          localStorage.setItem('cancelledRideId', res.data.ride?._id || '1');
          localStorage.setItem('suppressLFDR', 'true');
          localStorage.removeItem('activeRideId');
        } catch (_) {}
      }
    } catch (e) {
      console.error('Cancel ride failed', e);
    }
  };


  return (
    <div className='relative h-screen overflow-hidden'>
      <img className='w-28 absolute left-5 top-5' src={logo} alt="Logo" />
      {rideCompleted && (
        <div className='fixed inset-0 z-50 bg-black/40 flex items-center justify-center'>
          <div className='bg-white rounded-xl p-6 w-80 text-center'>
            <h3 className='text-xl font-semibold mb-2'>Ride Completed</h3>
            <p className='text-gray-600 mb-4'>Thanks for riding with us!</p>
            <button onClick={()=> setRideCompleted(false)} className='px-4 py-2 bg-[#10b461] text-white rounded-lg'>Close</button>
          </div>
        </div>
      )}
      {currentRide && (
        <div className='absolute right-5 top-5 z-40'>
          <button onClick={cancelRide} className='bg-red-500 hover:bg-red-600 text-white px-4 py-2 rounded-lg'>
            Cancel Ride
          </button>
        </div>
      )}
      <div className='absolute right-5 top-5 z-40'>
        <button
          onClick={() => setShowUserMenu(prev => !prev)}
          className='bg-white/90 hover:bg-white text-gray-700 px-3 py-2 rounded-full shadow flex items-center gap-2'
          title='Account'
        >
          <i className='ri-user-3-line text-xl'></i>
          <span className='hidden sm:block text-sm'>{user?.fullname?.firstname || 'Account'}</span>
        </button>
        {showUserMenu && (
          <div className='absolute right-0 mt-2 w-64 bg-white rounded-xl shadow-lg p-4'>
            <div className='mb-3'>
              <div className='font-semibold'>{user?.fullname?.firstname} {user?.fullname?.lastname}</div>
              <div className='text-sm text-gray-500 break-all'>{user?.email}</div>
            </div>
            <div className='flex gap-2'>
              <button
                onClick={() => navigate('/user/logout')}
                className='flex-1 bg-red-500 hover:bg-red-600 text-white py-2 rounded-lg flex items-center justify-center gap-2'
              >
                <i className='ri-logout-box-r-line'></i>
                <span>Logout</span>
              </button>
              <button
                onClick={() => setShowUserMenu(false)}
                className='px-4 py-2 rounded-lg bg-gray-100 text-gray-700 hover:bg-gray-200'
              >Close</button>
            </div>
          </div>
        )}
      </div>
      
      {/* Debug button - remove in production */}
      <div ref={mapContainerRef} className='h-screen w-screen' />
      <div className='absolute h-screen flex flex-col justify-end top-0 w-full '>
        <div className={`h-[30%] p-6 bg-white relative transition-all duration-300 ${(showPickupSearch || showDestinationSearch) ? 'opacity-0 pointer-events-none' : 'opacity-100'} ${pickup && destination ? 'ring-2 ring-[#10b461] ring-opacity-50' : ''}`}>
          <h4 className=' text-2xl font-semibold'>Find a trip</h4>
          <form onSubmit={(e) => { submithandler(e) }}>
            <div className="line absolute h-16 w-1 top-[40%] left-10  bg-[#10b461] rounded-full"></div>
            <input
              onClick={handlePickupClick}
              value={pickup}
              onChange={(e) => { setPickup(e.target.value) }}
              className={`bg-[#eee] px-12 py-2 text-lg rounderd-lg w-full mt-2 ${pickup ? 'border-2 border-[#10b461]' : ''}`}
              type="text" placeholder='Add a pick up location' />
            <input
              onClick={handleDestinationClick}
              value={destination}
              onChange={(e) => { setDestination(e.target.value) }}
              className={`bg-[#eee] px-12 py-2 text-lg rounderd-lg w-full mt-2 ${destination ? 'border-2 border-[#10b461]' : ''}`}
              type="text" placeholder='Enter your destination' />
            
          </form>
        </div>
        
        {/* Pickup Search Panel */}
        {showPickupSearch && (
          <div className='absolute top-0 left-0 right-0 bg-white z-30 h-full overflow-y-auto'>
            <div className='p-4'>
              <div className='flex justify-between items-center mb-4'>
                <h3 className='text-xl font-semibold'>Pickup Location</h3>
                <button 
                  onClick={() => setShowPickupSearch(false)}
                  className='text-2xl text-gray-400 hover:text-gray-600'
                >
                  <i className="ri-close-line"></i>
                </button>
              </div>
              <LocationSearchPanel 
                onLocationSelect={(location) => handleLocationSelect(location, 'pickup')}
                setpanelopen={setpanelopen}
                setvehiclePanelOpen={setvehiclePanelOpen}
                placeholder="Search pickup location..."
              />
            </div>
          </div>
        )}

        {/* Destination Search Panel */}
        {showDestinationSearch && (
          <div className='absolute top-0 left-0 right-0 bg-white z-30 h-full overflow-y-auto'>
            <div className='p-4'>
              <div className='flex justify-between items-center mb-4'>
                <h3 className='text-xl font-semibold'>Destination</h3>
                <button 
                  onClick={() => setShowDestinationSearch(false)}
                  className='text-2xl text-gray-400 hover:text-gray-600'
                >
                  <i className="ri-close-line"></i>
                </button>
              </div>
              <LocationSearchPanel 
                onLocationSelect={(location) => handleLocationSelect(location, 'destination')}
                setpanelopen={setpanelopen}
                setvehiclePanelOpen={setvehiclePanelOpen}
                placeholder="Search destination..."
              />
            </div>
          </div>
        )}
      </div>
        <div ref={vehilePanelRef} className='fixed w-full z-10 bottom-0 translate-y-full bg-white px-3 py-8'>
        <VehiclePanel 
          onVehicleSelect={handleVehicleSelect} 
          setvehiclePanelOpen={setvehiclePanelOpen}
          pickupLocation={pickupLocation}
          destinationLocation={destinationLocation}
        />
      </div>
      
      {/* Arrow indicator when vehicle panel should be available */}
      {pickup && destination && !vehiclePanelOpen && (
        <div className='absolute bottom-4 right-4 z-20'>
          <button
            onClick={() => setvehiclePanelOpen(true)}
            className='bg-[#10b461] text-white p-3 rounded-full shadow-lg hover:bg-[#0d8a4a] transition-colors'
            title="Choose Vehicle"
          >
            <i className="ri-arrow-right-line text-xl"></i>
          </button>
        </div>
      )}
      <div ref={confirmRidePanelRef} className='fixed w-full z-10 bottom-0 translate-y-full bg-white px-3 py-8'>
        <ConfirmRidePanel 
          selectedVehicle={selectedVehicle}
          pickup={pickup}
          destination={destination}
          pickupLocation={pickupLocation}
          destinationLocation={destinationLocation}
          onConfirm={handleRideRequest}
          setConfirmRidePanel={setConfirmRidePanel} 
        />
      </div>
      <div ref={vehicleFoundRef} className='fixed w-full z-10 bottom-0 translate-y-full bg-white px-3 py-8'>
        <LookingForDriver 
          setVehicleFound={setVehicleFound}
          selectedVehicle={selectedVehicle}
          pickup={pickup}
          destination={destination}
          pickupLocation={pickupLocation}
          destinationLocation={destinationLocation}
        />
      </div>
      <div ref={waitingForDriverRef} className='fixed w-full z-10 bottom-0 translate-y-full bg-white px-3 py-8'>
        <WaitingForDriver 
          waitingForDriver={waitingForDriver} 
          setWaitingForDriver={setWaitingForDriver} 
          driver={currentRide?.driver}
          pickup={currentRide?.pickup}
          destination={currentRide?.destination}
          fare={currentRide?.fare}
          otp={currentRide?.otp}
          onCancel={async () => {
            try {
              const token = localStorage.getItem('token');
              await axios.post(`${import.meta.env.VITE_BASE_URL}/rides/cancel`, {}, {
                headers: { Authorization: `Bearer ${token}` }
              });
              setWaitingForDriver(false);
            } catch (e) {}
          }}
        />
      </div>
    </div >
  )
}

export default Home





