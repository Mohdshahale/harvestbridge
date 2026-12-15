import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { ArrowRight, BellRing, LockKeyhole, MapPin, ShieldCheck } from 'lucide-react'
import { analyticsApi } from '../api/client'
import { useAuth } from '../context/AuthContext'

export default function LandingPage() {
  const { user } = useAuth()
  const [stats, setStats] = useState(null)

  useEffect(() => {
    analyticsApi
      .overview()
      .then(setStats)
      .catch(() => {})
  }, [])

  const primaryCta = user
    ? user.role === 'restaurant'
      ? { to: '/restaurant', label: 'Open Kitchen Console' }
      : { to: '/welfare', label: 'Open Live Rescue Feed' }
    : { to: '/auth', label: 'Get Started / Demo Sign-In' }

  const highlights = [
    {
      icon: BellRing,
      title: 'Automated Closing-Time Prompts',
      desc: 'APScheduler monitors each kitchen’s closing schedule and dispatches timely reminders to log surplus quantities and safe-consumption windows.',
    },
    {
      icon: MapPin,
      title: 'Geospatial Discovery & Live Feed',
      desc: 'Verified welfare operators inspect active batches on an interactive Leaflet map filtered by distance, food category, and expiry deadline.',
    },
    {
      icon: LockKeyhole,
      title: 'Atomic Claiming & PIN Handoff',
      desc: 'Database row-level locking prevents conflicting claims. Every reservation issues a 6-digit PIN verified at pickup for custody accountability.',
    },
    {
      icon: ShieldCheck,
      title: 'Lifecycle Expiry & Impact Tracking',
      desc: 'Background workers expire unclaimed food past its safe window while analytics track total meals rescued and waste diverted.',
    },
  ]

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 sm:py-16">
      <section className="rounded-3xl bg-gradient-to-br from-emerald-900 via-emerald-800 to-teal-900 px-6 py-12 text-white shadow-xl sm:px-12 sm:py-16">
        <div className="max-w-3xl">
          <span className="inline-flex items-center rounded-full bg-emerald-700/60 px-3 py-1 text-xs font-semibold uppercase tracking-wider text-emerald-100 ring-1 ring-emerald-400/30">
            Real-Time Surplus Food Rescue Platform
          </span>
          <h1 className="mt-4 text-3xl font-extrabold tracking-tight sm:text-5xl">
            Bridge commercial kitchens with local shelters before closing time.
          </h1>
          <p className="mt-4 text-base text-emerald-100/90 sm:text-lg">
            HarvestBridge connects hotels and restaurants with verified welfare organizations to rescue
            safe, unserved surplus meals through automated closing prompts, geospatial dispatch, and
            PIN-verified custody handoffs.
          </p>
          <div className="mt-8 flex flex-wrap items-center gap-3">
            <Link
              to={primaryCta.to}
              className="inline-flex items-center gap-2 rounded-xl bg-white px-5 py-3 text-sm font-bold text-emerald-900 shadow-sm hover:bg-emerald-50"
            >
              <span>{primaryCta.label}</span>
              <ArrowRight className="h-4 w-4" />
            </Link>
            <Link
              to="/impact"
              className="inline-flex items-center gap-2 rounded-xl border border-emerald-400/40 bg-emerald-800/40 px-5 py-3 text-sm font-semibold text-white hover:bg-emerald-800/70"
            >
              View Impact Dashboard
            </Link>
          </div>
        </div>

        {stats && (
          <div className="mt-10 grid grid-cols-2 gap-4 border-t border-emerald-700/60 pt-8 sm:grid-cols-4">
            <div>
              <div className="text-2xl font-extrabold sm:text-3xl">{stats.total_meals_rescued}</div>
              <div className="text-xs text-emerald-200">Meals Rescued</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold sm:text-3xl">{stats.total_waste_diverted_kg} kg</div>
              <div className="text-xs text-emerald-200">Food Waste Diverted</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold sm:text-3xl">{stats.active_listings}</div>
              <div className="text-xs text-emerald-200">Active Surplus Batches</div>
            </div>
            <div>
              <div className="text-2xl font-extrabold sm:text-3xl">
                {stats.participating_restaurants + stats.participating_welfare_partners}
              </div>
              <div className="text-xs text-emerald-200">Verified Partners</div>
            </div>
          </div>
        )}
      </section>

      <section className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {highlights.map((item) => {
          const Icon = item.icon
          return (
            <div key={item.title} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
              <div className="flex h-11 w-11 items-center justify-center rounded-xl bg-emerald-50 text-emerald-700">
                <Icon className="h-5 w-5" />
              </div>
              <h2 className="mt-4 text-base font-bold text-slate-900">{item.title}</h2>
              <p className="mt-2 text-sm leading-relaxed text-slate-600">{item.desc}</p>
            </div>
          )
        })}
      </section>
    </div>
  )
}
