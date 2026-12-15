import { useEffect, useRef } from 'react'
import L from 'leaflet'

export default function SurplusMap({
  listings = [],
  centerLat = 40.718,
  centerLon = -73.998,
  radiusKm = 10,
  selectedListingId = null,
  onSelectListing,
}) {
  const containerRef = useRef(null)
  const mapRef = useRef(null)
  const layerGroupRef = useRef(null)

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return

    const map = L.map(containerRef.current, {
      center: [centerLat, centerLon],
      zoom: 13,
      scrollWheelZoom: true,
    })

    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution: '&copy; OpenStreetMap contributors',
      maxZoom: 19,
    }).addTo(map)

    layerGroupRef.current = L.layerGroup().addTo(map)
    mapRef.current = map

    return () => {
      map.remove()
      mapRef.current = null
      layerGroupRef.current = null
    }
  }, [])

  useEffect(() => {
    const map = mapRef.current
    const group = layerGroupRef.current
    if (!map || !group) return

    group.clearLayers()

    // Welfare / user search center marker
    L.circleMarker([centerLat, centerLon], {
      radius: 8,
      color: '#1d4ed8',
      fillColor: '#3b82f6',
      fillOpacity: 0.9,
      weight: 2,
    })
      .bindPopup('<strong>Your Dispatch Hub</strong><br/>Search center')
      .addTo(group)

    // Proximity search radius circle
    if (radiusKm && radiusKm > 0) {
      L.circle([centerLat, centerLon], {
        radius: radiusKm * 1000,
        color: '#059669',
        fillColor: '#10b981',
        fillOpacity: 0.06,
        weight: 1.5,
        dashArray: '6 4',
      }).addTo(group)
    }

    listings.forEach((item) => {
      const isSelected = item.id === selectedListingId
      const isAvailable = item.status === 'available'
      const color = isAvailable ? '#059669' : '#d97706'

      const marker = L.circleMarker([item.latitude, item.longitude], {
        radius: isSelected ? 12 : 9,
        color: isSelected ? '#0f172a' : '#ffffff',
        fillColor: color,
        fillOpacity: 0.95,
        weight: isSelected ? 3 : 2,
      })

      const safeDate = new Date(item.safe_until).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      })

      const popupEl = document.createElement('div')
      popupEl.className = 'min-w-[200px] text-xs'
      popupEl.innerHTML = `
        <div style="font-weight:700;font-size:13px;color:#0f172a;margin-bottom:2px;">${item.title}</div>
        <div style="color:#475569;margin-bottom:6px;">${item.restaurant_name}</div>
        <div style="display:flex;gap:8px;margin-bottom:6px;font-weight:600;color:#065f46;">
          <span>${item.servings_count} servings</span>
          <span>•</span>
          <span>${item.estimated_weight_kg} kg</span>
        </div>
        <div style="color:#64748b;margin-bottom:8px;">Safe until <strong>${safeDate}</strong>${
          item.distance_km != null ? ` • ${item.distance_km} km away` : ''
        }</div>
      `
      if (onSelectListing) {
        const btn = document.createElement('button')
        btn.textContent = isAvailable ? 'Inspect & Claim' : 'View Details'
        btn.style.cssText =
          'width:100%;padding:6px 10px;border-radius:6px;border:none;background:#059669;color:white;font-weight:600;cursor:pointer;'
        btn.onclick = () => onSelectListing(item)
        popupEl.appendChild(btn)
      }

      marker.bindPopup(popupEl)
      marker.on('click', () => {
        if (onSelectListing) onSelectListing(item)
      })
      marker.addTo(group)
    })
  }, [listings, centerLat, centerLon, radiusKm, selectedListingId, onSelectListing])

  useEffect(() => {
    if (mapRef.current) {
      mapRef.current.setView([centerLat, centerLon], mapRef.current.getZoom(), { animate: true })
    }
  }, [centerLat, centerLon])

  return (
    <div className="relative h-[420px] w-full overflow-hidden rounded-2xl border border-slate-200 bg-slate-100 shadow-sm">
      <div ref={containerRef} className="h-full w-full" />
      <div className="pointer-events-none absolute bottom-3 left-3 z-[400] flex items-center gap-3 rounded-lg bg-white/90 px-3 py-1.5 text-xs font-medium text-slate-700 shadow backdrop-blur">
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-emerald-600" /> Available Surplus
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-2.5 w-2.5 rounded-full bg-blue-600" /> Dispatch Hub
        </span>
      </div>
    </div>
  )
}
