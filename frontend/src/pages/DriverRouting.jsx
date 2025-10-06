import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import mapboxgl from 'mapbox-gl'
import 'mapbox-gl/dist/mapbox-gl.css'

const DriverRouting = () => {
  const mapRef = useRef(null)
  const map = useRef(null)
  const [routeDrawn, setRouteDrawn] = useState(false)
  const routeBoundsRef = useRef(null)
  const [driverPos, setDriverPos] = useState(null)

  // Draw driver -> pickup route (pre-start)
  useEffect(() => {
    if (map.current) return
    mapboxgl.accessToken = import.meta.env.VITE_MAPBOX_TOKEN
    map.current = new mapboxgl.Map({
      container: mapRef.current,
      style: 'mapbox://styles/mapbox/streets-v11',
      center: [-95.09, 29.57],
      zoom: 11
    })
    // Try to use live geolocation for driver position
    if (navigator.geolocation) {
      navigator.geolocation.getCurrentPosition((pos) => {
        setDriverPos({ longitude: pos.coords.longitude, latitude: pos.coords.latitude })
      })
      const id = navigator.geolocation.watchPosition((pos) => {
        setDriverPos({ longitude: pos.coords.longitude, latitude: pos.coords.latitude })
      })
      return () => { try { navigator.geolocation.clearWatch(id) } catch (_) {} }
    }
  }, [])

  useEffect(() => {
    const m = map.current
    if (!m) return
    try {
      const pickup = JSON.parse(localStorage.getItem('lastPickup') || 'null')
      const start = driverPos || JSON.parse(localStorage.getItem('driverLoc') || 'null')
      if (!pickup || !start) return
      ;(async () => {
        const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${start.longitude},${start.latitude};${pickup.longitude},${pickup.latitude}?geometries=geojson&overview=full&access_token=${import.meta.env.VITE_MAPBOX_TOKEN}`
        const res = await fetch(url)
        const data = await res.json()
        const route = data?.routes?.[0]?.geometry
        if (!route) return
        if (m.getLayer('drv-route')) m.removeLayer('drv-route')
        if (m.getSource('drv-route')) m.removeSource('drv-route')
        m.addSource('drv-route', { type: 'geojson', data: { type: 'Feature', geometry: route } })
        m.addLayer({ id: 'drv-route', type: 'line', source: 'drv-route', paint: { 'line-color': '#10b461', 'line-width': 5, 'line-opacity': 0.9 } })
        // add start and end markers
        new mapboxgl.Marker({ color: '#111' }).setLngLat([start.longitude, start.latitude]).addTo(m)
        new mapboxgl.Marker({ color: '#10b461' }).setLngLat([pickup.longitude, pickup.latitude]).addTo(m)
        const bounds = new mapboxgl.LngLatBounds()
        route.coordinates.forEach((c) => bounds.extend(c))
        routeBoundsRef.current = bounds
        m.fitBounds(bounds, { padding: 60, duration: 800 })
        setRouteDrawn(true)
      })()
    } catch (_) {}
  }, [driverPos])

  const handleRecenter = () => {
    const m = map.current
    if (m && routeBoundsRef.current) {
      m.fitBounds(routeBoundsRef.current, { padding: 60, duration: 600 })
    }
  }

  const handleStartTrip = async () => {
    try {
      const pickup = JSON.parse(localStorage.getItem('lastPickup') || 'null')
      const dest = JSON.parse(localStorage.getItem('lastDestination') || 'null')
      if (!pickup || !dest) return
      // redraw pickup -> destination
      const m = map.current
      if (!m) return
      const url = `https://api.mapbox.com/directions/v5/mapbox/driving/${pickup.longitude},${pickup.latitude};${dest.longitude},${dest.latitude}?geometries=geojson&overview=full&access_token=${import.meta.env.VITE_MAPBOX_TOKEN}`
      const res = await fetch(url)
      const data = await res.json()
      const route = data?.routes?.[0]?.geometry
      if (!route) return
      if (m.getLayer('drv-route')) m.removeLayer('drv-route')
      if (m.getSource('drv-route')) m.removeSource('drv-route')
      m.addSource('drv-route', { type: 'geojson', data: { type: 'Feature', geometry: route } })
      m.addLayer({ id: 'drv-route', type: 'line', source: 'drv-route', paint: { 'line-color': '#10b461', 'line-width': 5, 'line-opacity': 0.9 } })
      const bounds = new mapboxgl.LngLatBounds()
      route.coordinates.forEach((c) => bounds.extend(c))
      routeBoundsRef.current = bounds
      m.fitBounds(bounds, { padding: 60, duration: 800 })
    } catch (_) {}
  }

  return (
    <div className='h-screen overflow-hidden'>
      <Link to='/driver-home' className='fixed right-2 top-2 h-10 w-10 bg-white flex items-center justify-center rounded-full'>
        <i className='text-lg font-medium ri-home-5-line'></i>
      </Link>
      <div ref={mapRef} className='h-[70%] w-full' />
      <div className='h-[30%] p-4 bg-white border-t'>
        <h3 className='text-lg font-semibold mb-2'>Navigate</h3>
        <div className='flex gap-2'>
          <button onClick={handleRecenter} className='px-4 py-2 rounded bg-gray-200'>Re-center</button>
          <button onClick={handleStartTrip} className='px-4 py-2 rounded bg-green-600 text-white'>Start Trip</button>
        </div>
      </div>
    </div>
  )
}

export default DriverRouting


