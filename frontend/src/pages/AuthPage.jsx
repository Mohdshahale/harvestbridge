import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Building2, Sparkles, UtensilsCrossed } from 'lucide-react'
import { useAuth } from '../context/AuthContext'

export default function AuthPage() {
  const { login, register } = useAuth()
  const navigate = useNavigate()

  const [mode, setMode] = useState('login')
  const [role, setRole] = useState('restaurant')
  const [error, setError] = useState('')
  const [submitting, setSubmitting] = useState(false)

  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')

  // Restaurant fields
  const [restName, setRestName] = useState('')
  const [cuisineType, setCuisineType] = useState('Multi-Cuisine')
  const [restAddress, setRestAddress] = useState('')
  const [restPhone, setRestPhone] = useState('')
  const [restLat, setRestLat] = useState('40.7145')
  const [restLon, setRestLon] = useState('-74.0062')
  const [openingTime, setOpeningTime] = useState('09:00')
  const [closingTime, setClosingTime] = useState('22:30')

  // Welfare fields
  const [orgName, setOrgName] = useState('')
  const [orgType, setOrgType] = useState('Community Kitchen')
  const [orgAddress, setOrgAddress] = useState('')
  const [orgPhone, setOrgPhone] = useState('')
  const [orgLat, setOrgLat] = useState('40.7180')
  const [orgLon, setOrgLon] = useState('-74.0010')
  const [capacity, setCapacity] = useState('150')

  const routeAfterAuth = (user) => {
    if (user.role === 'restaurant') navigate('/restaurant')
    else navigate('/welfare')
  }

  const handleQuickDemo = async (demoEmail) => {
    setError('')
    setSubmitting(true)
    try {
      const user = await login(demoEmail, 'demo1234')
      routeAfterAuth(user)
    } catch (err) {
      setError(err.response?.data?.detail || 'Demo login failed')
    } finally {
      setSubmitting(false)
    }
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setError('')
    setSubmitting(true)
    try {
      if (mode === 'login') {
        const user = await login(email, password)
        routeAfterAuth(user)
      } else {
        const payload = {
          email,
          password,
          full_name: fullName,
          role,
        }
        if (role === 'restaurant') {
          payload.restaurant = {
            name: restName,
            cuisine_type: cuisineType,
            address: restAddress,
            phone: restPhone,
            latitude: parseFloat(restLat),
            longitude: parseFloat(restLon),
            opening_time: openingTime,
            closing_time: closingTime,
            timezone_offset_minutes: -new Date().getTimezoneOffset(),
            prompt_lead_minutes: 30,
            auto_prompt_enabled: true,
          }
        } else {
          payload.welfare = {
            organization_name: orgName,
            organization_type: orgType,
            address: orgAddress,
            phone: orgPhone,
            latitude: parseFloat(orgLat),
            longitude: parseFloat(orgLon),
            capacity_meals_per_day: parseInt(capacity, 10) || 150,
          }
        }
        const user = await register(payload)
        routeAfterAuth(user)
      }
    } catch (err) {
      setError(err.response?.data?.detail || 'Authentication failed. Check your inputs.')
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-10 sm:px-6">
      <div className="grid gap-8 lg:grid-cols-5">
        <div className="lg:col-span-2 space-y-4">
          <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-5">
            <div className="flex items-center gap-2 text-sm font-bold text-emerald-900">
              <Sparkles className="h-4 w-4 text-emerald-600" />
              One-Click Demo Access
            </div>
            <p className="mt-1.5 text-xs text-emerald-800/90">
              Explore the pre-seeded kitchens, active surplus map, closing-time prompts, and PIN handoff flow.
            </p>
            <div className="mt-4 space-y-2.5">
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleQuickDemo('kitchen@grandmeridian.demo')}
                className="flex w-full items-center gap-3 rounded-xl border border-emerald-300 bg-white px-3.5 py-2.5 text-left transition hover:bg-emerald-100/60"
              >
                <UtensilsCrossed className="h-5 w-5 text-emerald-600" />
                <div>
                  <div className="text-xs font-bold text-slate-900">Grand Meridian Hotel Kitchen</div>
                  <div className="text-[11px] text-slate-500">Restaurant Manager Role</div>
                </div>
              </button>
              <button
                type="button"
                disabled={submitting}
                onClick={() => handleQuickDemo('dispatch@hopekitchen.demo')}
                className="flex w-full items-center gap-3 rounded-xl border border-blue-200 bg-white px-3.5 py-2.5 text-left transition hover:bg-blue-50"
              >
                <Building2 className="h-5 w-5 text-blue-600" />
                <div>
                  <div className="text-xs font-bold text-slate-900">Hope Community Kitchen</div>
                  <div className="text-[11px] text-slate-500">Welfare Operator Role</div>
                </div>
              </button>
            </div>
          </div>
        </div>

        <div className="lg:col-span-3 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex gap-2 rounded-xl bg-slate-100 p-1">
            <button
              type="button"
              onClick={() => setMode('login')}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'login' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Sign In
            </button>
            <button
              type="button"
              onClick={() => setMode('register')}
              className={`flex-1 rounded-lg py-2 text-sm font-semibold transition ${
                mode === 'register' ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600'
              }`}
            >
              Register Organization
            </button>
          </div>

          {error && (
            <div className="mt-4 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {error}
            </div>
          )}

          <form onSubmit={handleSubmit} className="mt-5 space-y-4">
            {mode === 'register' && (
              <div>
                <label className="block text-xs font-semibold text-slate-700">Account Role</label>
                <div className="mt-1.5 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => setRole('restaurant')}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                      role === 'restaurant'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    Restaurant / Hotel
                  </button>
                  <button
                    type="button"
                    onClick={() => setRole('welfare')}
                    className={`rounded-xl border px-3 py-2 text-xs font-semibold ${
                      role === 'welfare'
                        ? 'border-emerald-600 bg-emerald-50 text-emerald-800'
                        : 'border-slate-200 text-slate-600'
                    }`}
                  >
                    Welfare / Shelter
                  </button>
                </div>
              </div>
            )}

            <div className="grid gap-3 sm:grid-cols-2">
              {mode === 'register' && (
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-slate-700">Contact Full Name</label>
                  <input
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Alex Rivera"
                    className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              )}

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="ops@organization.org"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="sm:col-span-2">
                <label className="block text-xs font-semibold text-slate-700">Password</label>
                <input
                  type="password"
                  required
                  minLength={6}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  className="mt-1 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm focus:border-emerald-500 focus:outline-none"
                />
              </div>
            </div>

            {mode === 'register' && role === 'restaurant' && (
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Kitchen & Closing Schedule
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    value={restName}
                    onChange={(e) => setRestName(e.target.value)}
                    placeholder="Kitchen / Hotel Name"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    value={cuisineType}
                    onChange={(e) => setCuisineType(e.target.value)}
                    placeholder="Cuisine Type"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    value={restAddress}
                    onChange={(e) => setRestAddress(e.target.value)}
                    placeholder="Street Address"
                    className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    value={restPhone}
                    onChange={(e) => setRestPhone(e.target.value)}
                    placeholder="Phone (+1-555-0100)"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="number"
                      step="any"
                      required
                      value={restLat}
                      onChange={(e) => setRestLat(e.target.value)}
                      placeholder="Lat"
                      className="rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                    />
                    <input
                      type="number"
                      step="any"
                      required
                      value={restLon}
                      onChange={(e) => setRestLon(e.target.value)}
                      placeholder="Lon"
                      className="rounded-xl border border-slate-300 px-2.5 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">Opening Time</label>
                    <input
                      type="time"
                      value={openingTime}
                      onChange={(e) => setOpeningTime(e.target.value)}
                      className="mt-0.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-500">Closing Time (Prompt Trigger)</label>
                    <input
                      type="time"
                      value={closingTime}
                      onChange={(e) => setClosingTime(e.target.value)}
                      className="mt-0.5 w-full rounded-xl border border-slate-300 px-3 py-2 text-sm"
                    />
                  </div>
                </div>
              </div>
            )}

            {mode === 'register' && role === 'welfare' && (
              <div className="space-y-3 border-t border-slate-100 pt-4">
                <div className="text-xs font-bold uppercase tracking-wider text-slate-500">
                  Welfare Organization Profile
                </div>
                <div className="grid gap-3 sm:grid-cols-2">
                  <input
                    required
                    value={orgName}
                    onChange={(e) => setOrgName(e.target.value)}
                    placeholder="Organization Name"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    value={orgType}
                    onChange={(e) => setOrgType(e.target.value)}
                    placeholder="Shelter / Community Kitchen"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    value={orgAddress}
                    onChange={(e) => setOrgAddress(e.target.value)}
                    placeholder="Dispatch Address"
                    className="sm:col-span-2 rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    required
                    value={orgPhone}
                    onChange={(e) => setOrgPhone(e.target.value)}
                    placeholder="Phone (+1-555-0200)"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    value={capacity}
                    onChange={(e) => setCapacity(e.target.value)}
                    placeholder="Daily Meal Capacity"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    step="any"
                    required
                    value={orgLat}
                    onChange={(e) => setOrgLat(e.target.value)}
                    placeholder="Latitude"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                  <input
                    type="number"
                    step="any"
                    required
                    value={orgLon}
                    onChange={(e) => setOrgLon(e.target.value)}
                    placeholder="Longitude"
                    className="rounded-xl border border-slate-300 px-3 py-2 text-sm"
                  />
                </div>
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-sm font-bold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
            >
              {submitting ? 'Please wait...' : mode === 'login' ? 'Sign In' : 'Create Account'}
            </button>
          </form>
        </div>
      </div>
    </div>
  )
}
