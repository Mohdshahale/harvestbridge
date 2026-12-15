import { useCallback, useEffect, useRef, useState } from 'react'
import { Bell, CheckCircle2, Clock, KeyRound, PlusCircle, Trash2 } from 'lucide-react'
import { claimsApi, listingsApi, restaurantApi } from '../api/client'
import PromptBanner from '../components/PromptBanner'

export default function RestaurantDashboard() {
  const [profile, setProfile] = useState(null)
  const [prompts, setPrompts] = useState([])
  const [listings, setListings] = useState([])
  const [pinInputs, setPinInputs] = useState({})
  const [feedback, setFeedback] = useState(null)
  const [loading, setLoading] = useState(true)

  // New surplus listing form
  const formRef = useRef(null)
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [foodCategory, setFoodCategory] = useState('cooked_meals')
  const [dietaryTags, setDietaryTags] = useState('Vegetarian')
  const [servingsCount, setServingsCount] = useState('30')
  const [weightKg, setWeightKg] = useState('12.5')
  const [safeMinutes, setSafeMinutes] = useState('180')
  const [pickupInstructions, setPickupInstructions] = useState('Collect at service entrance')

  // Schedule settings
  const [closingTime, setClosingTime] = useState('22:30')
  const [leadMinutes, setLeadMinutes] = useState('30')
  const [autoPrompt, setAutoPrompt] = useState(true)

  const loadAll = useCallback(async () => {
    try {
      const [prof, prm, list] = await Promise.all([
        restaurantApi.getProfile(),
        restaurantApi.getPrompts(),
        listingsApi.list({ mine: true }),
      ])
      setProfile(prof)
      setClosingTime(prof.closing_time)
      setLeadMinutes(String(prof.prompt_lead_minutes))
      setAutoPrompt(prof.auto_prompt_enabled)
      setPrompts(prm)
      setListings(list)
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.detail || 'Failed to load kitchen data' })
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadAll()
  }, [loadAll])

  const handleCreateListing = async (e) => {
    e.preventDefault()
    setFeedback(null)
    try {
      await listingsApi.create({
        title,
        description,
        food_category: foodCategory,
        dietary_tags: dietaryTags,
        servings_count: parseInt(servingsCount, 10),
        estimated_weight_kg: parseFloat(weightKg),
        safe_window_minutes: parseInt(safeMinutes, 10),
        pickup_instructions: pickupInstructions,
      })
      setTitle('')
      setDescription('')
      setFeedback({ type: 'success', text: 'Surplus batch published to nearby welfare operators!' })
      loadAll()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.detail || 'Could not create listing' })
    }
  }

  const handleVerifyPin = async (listing) => {
    const pin = pinInputs[listing.id] || ''
    setFeedback(null)
    try {
      await claimsApi.verifyHandoff(listing.active_claim_id, pin)
      setFeedback({
        type: 'success',
        text: `Handoff verified for "${listing.title}"! Impact analytics updated.`,
      })
      loadAll()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.detail || 'PIN verification failed' })
    }
  }

  const handleCancelListing = async (listingId) => {
    setFeedback(null)
    try {
      await listingsApi.cancel(listingId)
      setFeedback({ type: 'success', text: 'Listing cancelled.' })
      loadAll()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.detail || 'Failed to cancel listing' })
    }
  }

  const handleSaveSchedule = async (e) => {
    e.preventDefault()
    setFeedback(null)
    try {
      await restaurantApi.updateProfile({
        closing_time: closingTime,
        prompt_lead_minutes: parseInt(leadMinutes, 10),
        auto_prompt_enabled: autoPrompt,
      })
      setFeedback({ type: 'success', text: 'Closing schedule and prompt preferences updated.' })
      loadAll()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.detail || 'Failed to update schedule' })
    }
  }

  const handleTriggerPrompt = async () => {
    setFeedback(null)
    try {
      await restaurantApi.triggerPromptNow()
      loadAll()
    } catch (err) {
      setFeedback({ type: 'error', text: err.response?.data?.detail || 'Could not trigger prompt' })
    }
  }

  const handleDismissPrompt = async (promptId, status) => {
    await restaurantApi.updatePromptStatus(promptId, status)
    loadAll()
  }

  if (loading) {
    return <div className="p-10 text-center text-sm text-slate-500">Loading Kitchen Console...</div>
  }

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900">{profile?.name}</h1>
          <p className="text-sm text-slate-600">
            {profile?.address} • Daily close at <strong>{profile?.closing_time}</strong>
          </p>
        </div>
        <button
          onClick={handleTriggerPrompt}
          className="inline-flex items-center gap-2 self-start rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100"
        >
          <Bell className="h-4 w-4" />
          Simulate Closing Prompt Now
        </button>
      </div>

      <PromptBanner
        prompts={prompts}
        onLogSurplus={() => formRef.current?.scrollIntoView({ behavior: 'smooth' })}
        onDismiss={handleDismissPrompt}
      />

      {feedback && (
        <div
          className={`rounded-xl border px-4 py-3 text-sm font-medium ${
            feedback.type === 'success'
              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
              : 'border-rose-200 bg-rose-50 text-rose-700'
          }`}
        >
          {feedback.text}
        </div>
      )}

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-1">
          <form
            ref={formRef}
            onSubmit={handleCreateListing}
            className="space-y-3.5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center gap-2 text-base font-bold text-slate-900">
              <PlusCircle className="h-5 w-5 text-emerald-600" />
              Log Unserved Surplus Batch
            </div>

            <input
              required
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="e.g., Banquet Herb Chicken & Rice Trays"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Storage condition, packaging details..."
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Category</label>
                <select
                  value={foodCategory}
                  onChange={(e) => setFoodCategory(e.target.value)}
                  className="mt-0.5 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                >
                  <option value="cooked_meals">Cooked Meals</option>
                  <option value="bakery">Bakery</option>
                  <option value="produce">Produce</option>
                  <option value="packaged">Packaged</option>
                  <option value="beverages">Beverages</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Dietary Tags</label>
                <input
                  value={dietaryTags}
                  onChange={(e) => setDietaryTags(e.target.value)}
                  placeholder="Halal, Vegan..."
                  className="mt-0.5 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Servings</label>
                <input
                  type="number"
                  min={1}
                  required
                  value={servingsCount}
                  onChange={(e) => setServingsCount(e.target.value)}
                  className="mt-0.5 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Weight (kg)</label>
                <input
                  type="number"
                  step="0.1"
                  min={0.1}
                  required
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="mt-0.5 w-full rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Safe Window</label>
                <select
                  value={safeMinutes}
                  onChange={(e) => setSafeMinutes(e.target.value)}
                  className="mt-0.5 w-full rounded-xl border border-slate-300 px-2 py-2 text-sm"
                >
                  <option value="60">1 hr</option>
                  <option value="120">2 hrs</option>
                  <option value="180">3 hrs</option>
                  <option value="240">4 hrs</option>
                  <option value="480">8 hrs</option>
                </select>
              </div>
            </div>

            <input
              value={pickupInstructions}
              onChange={(e) => setPickupInstructions(e.target.value)}
              placeholder="Pickup instructions (e.g. Loading dock B)"
              className="w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
            />

            <button
              type="submit"
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700"
            >
              Publish Surplus Listing
            </button>
          </form>

          <form
            onSubmit={handleSaveSchedule}
            className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-slate-900">
              <Clock className="h-4 w-4 text-emerald-600" />
              Automated Prompt Schedule
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Closing Time</label>
                <input
                  type="time"
                  value={closingTime}
                  onChange={(e) => setClosingTime(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold text-slate-600">Lead Time (min)</label>
                <input
                  type="number"
                  min={5}
                  max={180}
                  value={leadMinutes}
                  onChange={(e) => setLeadMinutes(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                />
              </div>
            </div>
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700">
              <input
                type="checkbox"
                checked={autoPrompt}
                onChange={(e) => setAutoPrompt(e.target.checked)}
                className="rounded border-slate-300 text-emerald-600"
              />
              Enable APScheduler daily closing-time reminders
            </label>
            <button
              type="submit"
              className="w-full rounded-xl border border-slate-300 bg-slate-50 py-2 text-xs font-bold text-slate-800 hover:bg-slate-100"
            >
              Save Schedule Settings
            </button>
          </form>
        </div>

        <div className="lg:col-span-2 space-y-4">
          <h2 className="text-lg font-bold text-slate-900">Your Surplus Batches & Handoffs</h2>
          {listings.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-sm text-slate-500">
              No surplus batches logged yet. Use the form on the left to publish your first batch.
            </div>
          ) : (
            listings.map((item) => (
              <div
                key={item.id}
                className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold uppercase ${
                          item.status === 'available'
                            ? 'bg-emerald-50 text-emerald-700'
                            : item.status === 'claimed'
                              ? 'bg-amber-50 text-amber-800'
                              : item.status === 'picked_up'
                                ? 'bg-blue-50 text-blue-700'
                                : 'bg-slate-100 text-slate-600'
                        }`}
                      >
                        {item.status.replace('_', ' ')}
                      </span>
                      <span className="text-xs text-slate-500">
                        Safe until {new Date(item.safe_until).toLocaleString()}
                      </span>
                    </div>
                    <h3 className="mt-1.5 text-base font-bold text-slate-900">{item.title}</h3>
                    <p className="text-xs text-slate-600">
                      {item.servings_count} servings • {item.estimated_weight_kg} kg • {item.dietary_tags}
                    </p>
                  </div>

                  {item.status === 'available' && (
                    <button
                      onClick={() => handleCancelListing(item.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-medium text-slate-600 hover:bg-rose-50 hover:text-rose-700"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      Cancel
                    </button>
                  )}
                </div>

                {item.status === 'claimed' && (
                  <div className="mt-4 flex flex-col gap-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 sm:flex-row sm:items-center sm:justify-between">
                    <div className="text-xs">
                      <div className="font-bold text-amber-900">
                        Reserved by: {item.claimed_by_welfare_name}
                      </div>
                      <div className="text-amber-800">
                        Ask the pickup coordinator for their 6-digit PIN to complete custody transfer.
                      </div>
                    </div>
                    <div className="flex items-center gap-2">
                      <div className="relative">
                        <KeyRound className="absolute left-2.5 top-2.5 h-3.5 w-3.5 text-slate-400" />
                        <input
                          type="text"
                          maxLength={6}
                          placeholder="6-digit PIN"
                          value={pinInputs[item.id] || ''}
                          onChange={(e) =>
                            setPinInputs((prev) => ({ ...prev, [item.id]: e.target.value }))
                          }
                          className="w-32 rounded-lg border border-amber-300 bg-white py-1.5 pl-8 pr-2.5 font-mono text-sm font-bold tracking-widest focus:outline-none"
                        />
                      </div>
                      <button
                        onClick={() => handleVerifyPin(item)}
                        className="rounded-lg bg-emerald-600 px-3 py-2 text-xs font-bold text-white hover:bg-emerald-700"
                      >
                        Verify Handoff
                      </button>
                    </div>
                  </div>
                )}

                {item.status === 'picked_up' && (
                  <div className="mt-3 inline-flex items-center gap-1.5 text-xs font-semibold text-blue-700">
                    <CheckCircle2 className="h-4 w-4" />
                    Custody verified & handed off to {item.claimed_by_welfare_name || 'partner'}
                  </div>
                )}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
