import { useEffect, useRef, useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'

const Riding = () => {
    const mapRef = useRef(null)
    const map = useRef(null)
    const [routeDrawn, setRouteDrawn] = useState(false)
    const userMarkerRef = useRef(null)
    const [payChoice, setPayChoice] = useState(localStorage.getItem('payChoice') || 'cash')
    const [showPayment, setShowPayment] = useState(false)
    const navigate = useNavigate()

    useEffect(() => {
        if (map.current) return
        mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN
        map.current = new mapboxgl.Map({
            container: mapRef.current,
            style: 'mapbox://styles/mapbox/streets-v11',
            center: [-95.09, 29.57],
            zoom: 11
        })
        // If you store ride data globally/context, fetch it here and draw route
        // For now, just ensure map mounts; route drawing is in next effect
    }, [])

    // Draw route depending on phase: to-pickup or to-destination
    useEffect(() => {
        const m = map.current
        if (!m || routeDrawn) return
        try {
            const phase = localStorage.getItem('routePhase') || 'to-pickup'
            const pickup = JSON.parse(localStorage.getItem('lastPickup') || 'null')
            const dest = JSON.parse(localStorage.getItem('lastDestination') || 'null')
            const driver = JSON.parse(localStorage.getItem('lastDriverLoc') || 'null')
            let start, end
            if (phase === 'to-destination' && pickup && dest) {
                start = pickup
                end = dest
            } else if (driver && pickup) {
                start = driver
                end = pickup
            } else {
                return
            }
            ;(async () => {
                const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${start.longitude},${start.latitude};${end.longitude},${end.latitude}?geometries=geojson&overview=full&access_token=${import.meta.env.VITE_MAPBOX_TOKEN}`
                const res = await fetch(url)
                const data = await res.json()
                const route = data?.routes?.[0]?.geometry
                if (!route) return
                if (m.getLayer('ride-route')) m.removeLayer('ride-route')
                if (m.getSource('ride-route')) m.removeSource('ride-route')
                m.addSource('ride-route', { type: 'geojson', data: { type: 'Feature', geometry: route } })
                m.addLayer({ id: 'ride-route', type: 'line', source: 'ride-route', paint: { 'line-color': '#10b461', 'line-width': 4 } })
                const bounds = new mapboxgl.LngLatBounds()
                route.coordinates.forEach((c) => bounds.extend(c))
                m.fitBounds(bounds, { padding: 60, duration: 800 })
                setRouteDrawn(true)
            })()
        } catch (_) {}
    }, [routeDrawn])

    // Live user marker update every second
    useEffect(() => {
        const m = map.current
        if (!m) return
        let id
        if (navigator.geolocation) {
            id = navigator.geolocation.watchPosition((pos) => {
                const lngLat = [pos.coords.longitude, pos.coords.latitude]
                if (userMarkerRef.current) userMarkerRef.current.remove()
                userMarkerRef.current = new mapboxgl.Marker({ color: '#2563eb' })
                    .setLngLat(lngLat)
                    .addTo(m)
            }, ()=>{}, { enableHighAccuracy: true, maximumAge: 0, timeout: 2000 })
        }
        return () => { try { navigator.geolocation.clearWatch(id) } catch(_){} }
    }, [])

    return (
        <div className="h-screen overflow-hidden">
            <Link to='/home' className='fixed right-2 top-2 h-10 w-10 bg-white flex items-center justify-center rounded-full'>
                <i className="text-lg font-medium ri-home-5-line"></i>
            </Link>
            <div ref={mapRef} className="h-1/2 w-full" />
            <div className='h-1/2 p-4'>
                <div className='flex items-center justify-between'>
                    <img className='h-12' src="https://swyft.pl/wp-content/uploads/2023/05/how-many-people-can-a-uberx-take.jpg" alt="" />
                    <div className='text-right'>
                        <h2 className='text-lg font-medium capitalize'>
                            {(() => { try { const d = JSON.parse(localStorage.getItem('lastDriver')||'null'); return d ? `${d.fullname?.firstname||''} ${d.fullname?.lastname||''}` : 'Driver'; } catch{ return 'Driver'; } })()}
                        </h2>
                        <h4 className='text-xl font-semibold -mt-1 -mb-1'>
                            {(() => { try { const d = JSON.parse(localStorage.getItem('lastDriver')||'null'); return d?.vehicle?.plate || ''; } catch{ return ''; } })()}
                        </h4>
                        <p className='text-sm text-gray-600'>
                            {(() => { try { const d = JSON.parse(localStorage.getItem('lastDriver')||'null'); return d?.vehicle?.type || ''; } catch{ return ''; } })()}
                        </p>
                    </div>
                </div>

                <div className='flex gap-2 justify-between flex-col items-center'>
                    <div className='w-full mt-5'>

                        <div className='flex items-center gap-5 p-3 border-b-2'>
                            <i className="text-lg ri-map-pin-2-fill"></i>
                            <div>
                                <h3 className='text-lg font-medium'>Pickup</h3>
                                <p className='text-sm -mt-1 text-gray-600'>
                                    {localStorage.getItem('lastPickupAddress') || 'Pickup location'}
                                </p>
                            </div>
                        </div>
                        <div className='flex items-center gap-5 p-3'>
                            <i className="ri-currency-line"></i>
                            <div>
                                <h3 className='text-lg font-medium'>${localStorage.getItem('lastFare') || ''} </h3>
                                <div className='mt-1 flex items-center gap-3'>
                                  <label className='flex items-center gap-1 text-sm'>
                                    <input type='radio' name='pay' checked={payChoice==='cash'} onChange={()=>{ setPayChoice('cash'); localStorage.setItem('payChoice','cash'); }} />
                                    Cash
                                  </label>
                                  <label className='flex items-center gap-1 text-sm'>
                                    <input type='radio' name='pay' checked={payChoice==='card'} onChange={()=>{ setPayChoice('card'); localStorage.setItem('payChoice','card'); }} />
                                    Card
                                  </label>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
                {payChoice==='cash' ? (
                  <button onClick={()=> setShowPayment(true)} className='w-full mt-5 bg-green-600 text-white font-semibold p-2 rounded-lg'>Make a Payment</button>
                ) : (
                  <button onClick={async ()=>{
                    try {
                      const token = localStorage.getItem('token');
                      const rideId = localStorage.getItem('lastRideId');
                      if (!rideId) {
                        alert('No active ride found.');
                        return;
                      }
                      const res = await fetch(`${import.meta.env.VITE_BASE_URL}/rides/${rideId}/checkout`, { method:'POST', headers: { 'Content-Type':'application/json', Authorization: `Bearer ${token}` } })
                      if (!res.ok) {
                        const err = await res.json().catch(()=>({}));
                        alert(err?.message || 'Failed to create checkout session');
                        return;
                      }
                      const data = await res.json();
                      if (data?.url) {
                        window.location.assign(data.url);
                      } else {
                        alert('Payment link unavailable');
                      }
                    } catch (e) {
                      alert('Payment initialization failed');
                    }
                  }} className='w-full mt-5 bg-indigo-600 text-white font-semibold p-2 rounded-lg'>Pay with Card</button>
                )}
            </div>
            {showPayment && (
                <div className='fixed inset-0 bg-black/40 flex items-center justify-center z-50'>
                    <div className='bg-white rounded-xl p-6 w-80 text-center'>
                        <h3 className='text-xl font-semibold mb-2'>Cash Payment</h3>
                        <p className='text-gray-600 mb-4'>Please give cash to your driver to complete the ride.</p>
                        <button onClick={()=> navigate('/home')} className='px-4 py-2 bg-[#10b461] text-white rounded-lg'>Close</button>
                    </div>
                </div>
            )}
        </div>
    )
}

export default Riding