import { Link, useNavigate } from 'react-router-dom';
import { useEffect, useRef, useState, useContext } from 'react';
import mapboxgl from 'mapbox-gl';
import 'mapbox-gl/dist/mapbox-gl.css';
import { useSocket } from '../context/SocketContext';
import { DriverDataContext } from '../context/DriverContext';
import axios from 'axios';

const DriverHome = () => {
    const [driverLocation, setDriverLocation] = useState(null);
    const [isOnline, setIsOnline] = useState(false);
    const [currentRide, setCurrentRide] = useState(null);
    const [mapLoaded, setMapLoaded] = useState(false);
    
    const { socket } = useSocket();
    const driverContext = useContext(DriverDataContext);
    const driver = driverContext?.driver;
    const mapContainerRef = useRef(null);
    const mapRef = useRef(null);
    const pickupMarkerRef = useRef(null);
    const navigate = useNavigate();

    console.log('DriverHome rendering, driver:', driver, 'socket:', socket);

    // Initialize Mapbox map
    useEffect(() => {
        if (mapRef.current) return;
        
        const token = import.meta.env.VITE_MAPBOX_TOKEN;
        if (!token) {
            console.error('Mapbox token not found');
            return;
        }
        
        mapboxgl.accessToken = token;
        try { if (typeof mapboxgl.setTelemetryDisabled === 'function') { mapboxgl.setTelemetryDisabled(true); } } catch (_) {}
        const defaultCenter = [-74.006, 40.7128];
        
        try {
            mapRef.current = new mapboxgl.Map({
                container: mapContainerRef.current,
                style: 'mapbox://styles/mapbox/streets-v11',
                center: defaultCenter,
                zoom: 12
            });
            
            mapRef.current.on('load', () => {
                setMapLoaded(true);
                console.log('Map loaded successfully');
            });
        } catch (error) {
            console.error('Error initializing map:', error);
        }

        if (navigator.geolocation) {
            navigator.geolocation.getCurrentPosition(
                (pos) => {
                    const coords = [pos.coords.longitude, pos.coords.latitude];
                    setDriverLocation({ latitude: pos.coords.latitude, longitude: pos.coords.longitude });
                    mapRef.current.setCenter(coords);
                    new mapboxgl.Marker().setLngLat(coords).addTo(mapRef.current);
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

    // Fetch driver's current ride on mount to persist across reloads
    useEffect(() => {
        const fetchCurrentRide = async () => {
            try {
                const token = localStorage.getItem('token') || localStorage.getItem('driverToken');
                if (!token) return;
                const res = await axios.get(`${import.meta.env.VITE_BASE_URL}/rides/driver/current`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                if (res?.data?.ride) setCurrentRide(res.data.ride);
            } catch (e) {
                // ignore
            }
        };
        fetchCurrentRide();
    }, []);

    // Fetch driver profile on mount to sync online status
    useEffect(() => {
        const fetchProfile = async () => {
            try {
                const token = localStorage.getItem('token') || localStorage.getItem('driverToken');
                if (!token) return;
                const res = await axios.get(`${import.meta.env.VITE_BASE_URL}/drivers/profile`, {
                    headers: { Authorization: `Bearer ${token}` }
                });
                const drv = res?.data?.driver;
                if (drv?.status) setIsOnline(drv.status === 'active');
            } catch (e) {
                console.error('Error fetching driver profile:', e);
            }
        };
        fetchProfile();
    }, []);

    // Join driver room once socket and driver are available (handles reconnects)
    useEffect(() => {
        if (!socket || !driver?._id) return;
        const join = () => { try { socket.emit('driver-login', driver._id); } catch (_) {} };
        if (socket.connected) join();
        socket.on('connect', join);
        return () => { socket.off('connect', join); };
    }, [socket, driver]);

    // Socket.IO event listeners
    useEffect(() => {
        if (!socket) return;

        socket.on('ride-accepted', (data) => {
            console.log('Ride accepted:', data);
            setCurrentRide(data.ride);
            try {
                if (data?.ride?.pickup?.coordinates) {
                    localStorage.setItem('lastPickup', JSON.stringify({
                        longitude: data.ride.pickup.coordinates.longitude,
                        latitude: data.ride.pickup.coordinates.latitude
                    }));
                    localStorage.setItem('lastPickupAddress', data.ride.pickup.address || '');
                }
                if (data?.ride?.destination?.coordinates) {
                    localStorage.setItem('lastDestination', JSON.stringify({
                        longitude: data.ride.destination.coordinates.longitude,
                        latitude: data.ride.destination.coordinates.latitude
                    }));
                    localStorage.setItem('lastDestinationAddress', data.ride.destination.address || '');
                }
                if (data?.ride?._id) {
                    localStorage.setItem('lastRideId', data.ride._id);
                }
            } catch (_) {}
            // Immediately navigate to routing view so driver sees route to pickup
            try { navigate('/driver-routing'); } catch (_) {}
        });

        socket.on('ride-offer', (payload) => {
            console.log('Ride offer received', payload);
            setCurrentRide(payload.ride);
        });

        socket.on('ride-status-update', (data) => {
            console.log('Ride status update:', data);
            if (data.status === 'completed' || data.status === 'cancelled') {
                setCurrentRide(null);
            }
        });

        return () => {
            socket.off('ride-accepted');
            socket.off('ride-offer');
            socket.off('ride-status-update');
        };
    }, [socket]);

    // Draw or update route from driver to pickup when accepted
    useEffect(() => {
        const map = mapRef.current;
        if (!map) return;
        const ride = currentRide;
        if (!ride || ride.status === 'requested') {
            // cleanup route if any
            if (map.getLayer('route-line')) map.removeLayer('route-line');
            if (map.getSource('route')) map.removeSource('route');
            if (pickupMarkerRef.current) {
                pickupMarkerRef.current.remove();
                pickupMarkerRef.current = null;
            }
            return;
        }
        if (!driverLocation || !ride?.pickup?.coordinates) return;
        const start = [driverLocation.longitude, driverLocation.latitude];
        const end = [ride.pickup.coordinates.longitude, ride.pickup.coordinates.latitude];

        (async () => {
            try {
                const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${start[0]},${start[1]};${end[0]},${end[1]}?geometries=geojson&overview=full&access_token=${import.meta.env.VITE_MAPBOX_TOKEN}`;
                const res = await fetch(url);
                const data = await res.json();
                const route = data?.routes?.[0]?.geometry;
                if (!route) return;

                const sourceData = {
                    type: 'geojson',
                    data: { type: 'Feature', geometry: route }
                };

                if (map.getLayer('route-line')) map.removeLayer('route-line');
                if (map.getSource('route')) map.removeSource('route');
                map.addSource('route', sourceData);
                map.addLayer({
                    id: 'route-line',
                    type: 'line',
                    source: 'route',
                    paint: { 'line-color': '#10b461', 'line-width': 4 }
                });

                // Pickup marker
                if (pickupMarkerRef.current) pickupMarkerRef.current.remove();
                pickupMarkerRef.current = new mapboxgl.Marker({ color: '#10b461' })
                    .setLngLat(end)
                    .addTo(map);

                // Fit bounds
                const bounds = new mapboxgl.LngLatBounds();
                route.coordinates.forEach((c) => bounds.extend(c));
                map.fitBounds(bounds, { padding: 60, duration: 800 });
            } catch (_) {}
        })();
    }, [currentRide, driverLocation]);

    // Toggle online/offline status
    const toggleStatus = async () => {
        try {
            const newStatus = isOnline ? 'inactive' : 'active';
            const token = localStorage.getItem('token') || localStorage.getItem('driverToken');
            await axios.put(
                `${import.meta.env.VITE_BASE_URL}/drivers/status`,
                { status: newStatus },
                { headers: { Authorization: `Bearer ${token}` } }
            );
            // If going online and we have a location, push it to backend
            if (newStatus === 'active' && driverLocation) {
                try {
                    await axios.put(
                        `${import.meta.env.VITE_BASE_URL}/drivers/location`,
                        {
                            latitude: driverLocation.latitude,
                            longitude: driverLocation.longitude,
                        },
                        { headers: { Authorization: `Bearer ${token}` } }
                    );
                } catch (locErr) {
                    console.error('Error sending initial location:', locErr);
                }
            }
            setIsOnline(!isOnline);
        } catch (error) {
            console.error('Error updating status:', error);
        }
    };

    // While online, push location immediately when available and every 10s
    useEffect(() => {
        if (!isOnline || !driverLocation) return;
        let cancelled = false;
        const token = localStorage.getItem('token') || localStorage.getItem('driverToken');
        const send = async () => {
            try {
                await axios.put(
                    `${import.meta.env.VITE_BASE_URL}/drivers/location`,
                    {
                        latitude: driverLocation.latitude,
                        longitude: driverLocation.longitude,
                    },
                    { headers: { Authorization: `Bearer ${token}` } }
                );
                try { localStorage.setItem('driverLoc', JSON.stringify(driverLocation)); } catch (_) {}
            } catch (e) {
                // ignore transient failures
            }
        };
        send();
        const id = setInterval(() => { if (!cancelled) send(); }, 10000);
        return () => { cancelled = true; clearInterval(id); };
    }, [isOnline, driverLocation]);

    return (
        <div className="min-h-screen overflow-y-auto bg-gray-100">
            <div>
                <Link to='/driver/logout' className='fixed right-2 top-2 h-10 w-10 bg-white flex items-center justify-center rounded-full z-10'>
                    <i className="text-lg font-medium ri-logout-box-r-line"></i>
                </Link>
            </div>
            <div className="h-1/2">
                <div ref={mapContainerRef} className='h-full w-full' />
                {/* Fallback if map fails to load */}
                {!mapLoaded && (
                    <div className='h-full w-full bg-gray-200 flex items-center justify-center absolute top-0 left-0'>
                        <div className='text-center'>
                            <i className="ri-map-line text-4xl text-gray-400 mb-2"></i>
                            <p className='text-gray-600'>Loading map...</p>
                        </div>
                    </div>
                )}
            </div>
            <div className='h-1/2 p-4 overflow-y-auto'>
                {/* Online/Offline Toggle */}
                <div className='flex items-center justify-between mb-4'>
                    <div className='flex items-center gap-3'>
                        <div className={`w-3 h-3 rounded-full ${isOnline ? 'bg-green-500' : 'bg-gray-400'}`}></div>
                        <span className='text-sm font-medium'>{isOnline ? 'Online' : 'Offline'}</span>
                    </div>
                    <button
                        onClick={toggleStatus}
                        className={`px-4 py-2 rounded-lg text-sm font-medium transition-colors ${
                            isOnline 
                                ? 'bg-red-500 text-white hover:bg-red-600' 
                                : 'bg-green-500 text-white hover:bg-green-600'
                        }`}
                    >
                        {isOnline ? 'Go Offline' : 'Go Online'}
                    </button>
                </div>

                {/* Driver Info */}
                <div className='flex items-center justify-between mb-4'>
                    <img className='h-12' src="https://swyft.pl/wp-content/uploads/2023/05/how-many-people-can-a-uberx-take.jpg" alt="" />
                    <div className='text-right'>
                        <h2 className='text-lg font-medium capitalize'>
                            {driver?.fullname ? 
                                (typeof driver.fullname === 'string' ? driver.fullname : 
                                 `${driver.fullname.firstname || ''} ${driver.fullname.lastname || ''}`.trim()) 
                                : 'Driver Name'
                            }
                        </h2>
                        <h4 className='text-xl font-semibold -mt-1 -mb-1'>{driver?.vehicle?.plate || 'ABC 1234'}</h4>
                        <p className='text-sm text-gray-600'>{driver?.vehicle?.type || 'Vehicle Type'}</p>
                    </div>
                </div>

                {/* Current Ride Info */}
                {currentRide ? (
                    <div className='bg-green-50 border border-green-200 rounded-lg p-4'>
                        <h3 className='text-lg font-semibold text-green-800 mb-3'>
                            {currentRide?.status === 'requested' ? 'Ride Offer' : 'Current Ride'}
                        </h3>
                        <div className='space-y-3'>
                            {currentRide?.user?.fullname && (
                                <div className='flex items-center gap-3'>
                                    <i className="ri-user-3-line text-green-600"></i>
                                    <div>
                                        <p className='text-sm font-medium'>Passenger</p>
                                        <p className='text-xs text-gray-600'>{currentRide.user.fullname.firstname} {currentRide.user.fullname.lastname}</p>
                                    </div>
                                </div>
                            )}
                            <div className='flex items-center gap-3'>
                                <i className="ri-map-pin-user-fill text-green-600"></i>
                                <div>
                                    <p className='text-sm font-medium'>Pickup</p>
                                    <p className='text-xs text-gray-600'>{currentRide.pickup?.address || 'Pickup location'}</p>
                                </div>
                            </div>
                            <div className='flex items-center gap-3'>
                                <i className="ri-map-pin-2-fill text-green-600"></i>
                                <div>
                                    <p className='text-sm font-medium'>Destination</p>
                                    <p className='text-xs text-gray-600'>{currentRide.destination?.address || 'Destination'}</p>
                                </div>
                            </div>
                            <div className='flex items-center gap-3'>
                                <i className="ri-currency-line text-green-600"></i>
                                <div>
                                    <p className='text-sm font-medium'>Fare: ${currentRide.fare || 0}</p>
                                    <p className='text-xs text-gray-600'>Cash Payment</p>
                                </div>
                            </div>
                        </div>
                        {/* Status controls */}
                        <div className='flex gap-2 mt-4'>
                            {currentRide?.status === 'requested' && (
                                <>
                                <button onClick={() => {
                                    try {
                                        const driverId = (driver && driver._id) || '';
                                        if (socket && driverId && currentRide?._id) {
                                            socket.emit('ride-offer:accept', { rideId: currentRide._id, driverId });
                                        }
                                    } catch (_) {}
                                }} className='px-3 py-2 rounded bg-green-600 text-white'>Accept</button>
                                <button onClick={() => {
                                    try {
                                        const driverId = (driver && driver._id) || '';
                                        if (socket && driverId && currentRide?._id) {
                                            socket.emit('ride-offer:decline', { rideId: currentRide._id, driverId });
                                            setCurrentRide(null);
                                        }
                                    } catch (_) {}
                                }} className='px-3 py-2 rounded bg-red-500 text-white'>Decline</button>
                                </>
                            )}
                            {currentRide?.status !== 'requested' && (
                            <button onClick={async ()=>{
                                try {
                                    const token = localStorage.getItem('token') || localStorage.getItem('driverToken');
                                    await axios.put(`${import.meta.env.VITE_BASE_URL}/rides/${currentRide._id}/status`, { status: 'arrived' }, { headers: { Authorization: `Bearer ${token}` } });
                                    setCurrentRide(prev => prev ? { ...prev, status: 'arrived' } : prev);
                                } catch (e) { console.error('Arrived update failed', e); }
                            }} className='px-3 py-2 rounded bg-gray-200'>Arrived</button>
                            )}
                            {currentRide?.status !== 'requested' && (
                            <button onClick={async ()=>{
                                try {
                                    const token = localStorage.getItem('token') || localStorage.getItem('driverToken');
                                    await axios.put(`${import.meta.env.VITE_BASE_URL}/rides/${currentRide._id}/status`, { status: 'started' }, { headers: { Authorization: `Bearer ${token}` } });
                                    setCurrentRide(prev => prev ? { ...prev, status: 'started' } : prev);
                                    navigate('/driver-routing');
                                } catch (e) { console.error('Start update failed', e); }
                            }} className='px-3 py-2 rounded bg-gray-200'>Start</button>
                            )}
                            {currentRide?.status !== 'requested' && (
                            <button onClick={async ()=>{
                                try {
                                    const token = localStorage.getItem('token') || localStorage.getItem('driverToken');
                                    await axios.put(`${import.meta.env.VITE_BASE_URL}/rides/${currentRide._id}/status`, { status: 'completed' }, { headers: { Authorization: `Bearer ${token}` } });
                                    setCurrentRide(null);
                                } catch (e) { console.error('Complete update failed', e); }
                            }} className='px-3 py-2 rounded bg-green-600 text-white'>Complete</button>
                            )}
                        </div>
                    </div>
                ) : (
                    <div className='bg-gray-50 border border-gray-200 rounded-lg p-4 text-center'>
                        <i className="ri-car-line text-4xl text-gray-400 mb-2"></i>
                        <p className='text-gray-600'>No active rides</p>
                        <p className='text-sm text-gray-500'>
                            {isOnline ? 'Waiting for ride requests…' : 'Go online to receive ride requests'}
                        </p>
                    </div>
                )}
            </div>
        </div>
    )
}

export default DriverHome