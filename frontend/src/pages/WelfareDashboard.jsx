import { useCallback, useEffect, useState } from 'react'
import { KeyRound, RefreshCw, Search, ShieldCheck, XCircle } from 'lucide-react'
import { claimsApi, listingsApi } from '../api/client'
import { useAuth } from '../context/AuthContext'
import SurplusMap from '../components/SurplusMap'
import ListingCard from '../components/ListingCard'
import ClaimPinModal from '../components/ClaimPinModal'

export default function WelfareDashboard() {
  const { user } = useAuth()
  const welfareProfile = user?.welfare_profile

  const [centerLat, setCenterLat] = useState(welfareProfile?.latitude || 40.718)
  const [centerLon, setCenterLon] = useState(welfareProfile?.longitude || -74.001)
  const [radiusKm, setRadiusKm] = useState(15)
  const [category, setCategory] = useState('')
  const [dietary, setDietary] = useState('')
  const [maxDeadlineMins, setMaxDeadlineMins] = useState('')

  const [listings, setListings] = useState([])
  const [myClaims, setMyClaims] = useState([])
  const [selectedListing, setSelectedListing] = useState(null)
  const [claimingId, setClaimingId] = useState(null)
  const [modalClaim, setModalClaim] = useState(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    if (welfareProfile) {
      setCenterLat(welfareProfile.latitude)
      setCenterLon(welfareProfile.longitude)
    }
  }, [welfareProfile])

  const loadFeed = useCallback(async () => {
    setError('')
    try {
      const params = {
        lat: centerLat,
        lon: centerLon,
        radius_km: radiusKm,
        status: 'available',
      }
      if (category) params.food_category = category
      if (dietary.trim()) params.dietary = dietary.trim()
      if (maxDeadlineMins) params.max_minutes_until_expiry = parseInt(maxDeadlineMins, 10)

      const [feed, claims] = await Promise.all([
        listingsApi.list(params),
        claimsApi.myClaims(),
      ])
      setListings(feed)
      setMyClaims(claims)
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to load live feed')
    } finally {
      setLoading(false)
    }
  }, [centerLat, centerLon, radiusKm, category, dietary, maxDeadlineMins])

  useEffect(() => {
    loadFeed()
  }, [loadFeed])

  const handleClaim = async (listing) => {
    setError('')
    setClaimingId(listing.id)
    try {
      const claim = await claimsApi.claim({
        listing_id: listing.id,
        notes: 'Dispatch team assigned for immediate pickup',
      })
      setModalClaim(claim)
      await loadFeed()
    } catch (err) {
      setError(err.response?.data?.detail || 'Claim failed (batch may have just been claimed)')
      await loadFeed()
    } finally {
      setClaimingId(null)
    }
  }

  const handleCancelClaim = async (claimId) => {
    setError('')
    try {
      await claimsApi.cancelClaim(claimId)
      await loadFeed()
    } catch (err) {
      setError(err.response?.data?.detail || 'Could not release claim')
    }
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
            <ShieldCheck className="h-4 w-4" />
            Verified Welfare Operator
          </div>
          <h1 className="text-2xl font-extrabold text-slate-900">
            {welfareProfile?.organization_name || 'Live Surplus Discovery'}
          </h1>
        </div>
        <button
          onClick={loadFeed}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 shadow-sm hover:bg-slate-50"
        >
          <RefreshCw className="h-3.5 w-3.5" />
          Refresh Feed
        </button>
      </div>

      {/* Geospatial & Dietary Filters */}
      <div className="grid gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
        <div>
          <label className="text-[11px] font-semibold uppercase text-slate-500">
            Search Radius: {radiusKm} km
          </label>
          <input
            type="range"
            min={2}
            max={50}
            value={radiusKm}
            onChange={(e) => setRadiusKm(Number(e.target.value))}
            className="mt-2 w-full accent-emerald-600"
          />
        </div>

        <div>
          <label className="text-[11px] font-semibold uppercase text-slate-500">Food Category</label>
          <select
            value={category}
            onChange={(e) => setCategory(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
          >
            <option value="">All Categories</option>
            <option value="cooked_meals">Cooked Meals</option>
            <option value="bakery">Bakery</option>
            <option value="produce">Produce</option>
            <option value="packaged">Packaged</option>
            <option value="beverages">Beverages</option>
          </select>
        </div>

        <div>
          <label className="text-[11px] font-semibold uppercase text-slate-500">Dietary Filter</label>
          <div className="relative mt-1">
            <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-slate-400" />
            <input
              value={dietary}
              onChange={(e) => setDietary(e.target.value)}
              placeholder="Vegan, Halal, Gluten-Free"
              className="w-full rounded-xl border border-slate-300 py-2 pl-8 pr-3 text-sm"
            />
          </div>
        </div>

        <div>
          <label className="text-[11px] font-semibold uppercase text-slate-500">Pickup Deadline</label>
          <select
            value={maxDeadlineMins}
            onChange={(e) => setMaxDeadlineMins(e.target.value)}
            className="mt-1 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
          >
            <option value="">Any Safe Window</option>
            <option value="120">Within 2 hours</option>
            <option value="240">Within 4 hours</option>
            <option value="480">Within 8 hours</option>
          </select>
        </div>

        <div className="flex items-end">
          <div className="w-full rounded-xl bg-slate-50 px-3 py-2 text-xs text-slate-600">
            Hub: <span className="font-mono font-semibold">{centerLat.toFixed(3)}, {centerLon.toFixed(3)}</span>
          </div>
        </div>
      </div>

      {error && (
        <div className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm font-medium text-rose-700">
          {error}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="lg:col-span-7 space-y-6">
          <SurplusMap
            listings={listings}
            centerLat={centerLat}
            centerLon={centerLon}
            radiusKm={radiusKm}
            selectedListingId={selectedListing?.id}
            onSelectListing={(item) => setSelectedListing(item)}
          />

          <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-base font-bold text-slate-900">Your Claimed Pickups & PINs</h2>
            <div className="mt-3 space-y-3">
              {myClaims.length === 0 ? (
                <p className="text-sm text-slate-500">
                  No claimed batches yet. Claim an active listing to generate a pickup PIN.
                </p>
              ) : (
                myClaims.map((claim) => (
                  <div
                    key={claim.id}
                    className="flex flex-col justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 sm:flex-row sm:items-center"
                  >
                    <div>
                      <div className="flex items-center gap-2">
                        <span
                          className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase ${
                            claim.status === 'active'
                              ? 'bg-amber-100 text-amber-800'
                              : claim.status === 'completed'
                                ? 'bg-blue-100 text-blue-800'
                                : 'bg-slate-200 text-slate-600'
                          }`}
                        >
                          {claim.status}
                        </span>
                        <span className="text-xs font-semibold text-slate-900">
                          {claim.listing_title}
                        </span>
                      </div>
                      <div className="mt-1 text-xs text-slate-600">
                        {claim.restaurant_name} • {claim.servings_count} servings •{' '}
                        {claim.restaurant_address}
                      </div>
                    </div>

                    <div className="flex items-center gap-2.5">
                      <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-white px-3 py-1.5 font-mono text-sm font-extrabold text-emerald-800">
                        <KeyRound className="h-3.5 w-3.5 text-emerald-600" />
                        {claim.pickup_pin}
                      </div>
                      {claim.status === 'active' && (
                        <button
                          onClick={() => handleCancelClaim(claim.id)}
                          title="Release claim"
                          className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600"
                        >
                          <XCircle className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        <div className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-base font-bold text-slate-900">
              Available Surplus ({listings.length})
            </h2>
            <span className="text-xs text-slate-500">Sorted by proximity</span>
          </div>

          {loading ? (
            <div className="rounded-2xl bg-white p-8 text-center text-sm text-slate-500">
              Scanning nearby kitchens...
            </div>
          ) : listings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No active surplus matches your radius and filters right now.
            </div>
          ) : (
            listings.map((item) => (
              <ListingCard
                key={item.id}
                listing={item}
                selected={selectedListing?.id === item.id}
                onSelect={setSelectedListing}
                onClaim={handleClaim}
                claiming={claimingId === item.id}
                canClaim={true}
              />
            ))
          )}
        </div>
      </div>

      <ClaimPinModal claim={modalClaim} onClose={() => setModalClaim(null)} />
    </div>
  )
}
