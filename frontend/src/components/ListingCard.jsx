import { Clock, MapPin, Package, ShieldCheck, Utensils } from 'lucide-react'

const CATEGORY_LABELS = {
  cooked_meals: 'Cooked Meals',
  bakery: 'Bakery & Bread',
  produce: 'Fresh Produce',
  packaged: 'Packaged Goods',
  beverages: 'Beverages',
}

const STATUS_BADGE = {
  available: 'bg-emerald-50 text-emerald-700 border-emerald-200',
  claimed: 'bg-amber-50 text-amber-700 border-amber-200',
  picked_up: 'bg-blue-50 text-blue-700 border-blue-200',
  expired: 'bg-rose-50 text-rose-700 border-rose-200',
  cancelled: 'bg-slate-100 text-slate-600 border-slate-200',
}

function getCountdownLabel(safeUntilIso) {
  const diffMs = new Date(safeUntilIso).getTime() - Date.now()
  if (diffMs <= 0) return 'Expired'
  const mins = Math.floor(diffMs / 60000)
  if (mins < 60) return `${mins}m left`
  const hrs = Math.floor(mins / 60)
  const rem = mins % 60
  return `${hrs}h ${rem}m left`
}

export default function ListingCard({
  listing,
  selected = false,
  onSelect,
  onClaim,
  claiming = false,
  canClaim = false,
}) {
  const countdown = getCountdownLabel(listing.safe_until)
  const urgent = new Date(listing.safe_until).getTime() - Date.now() < 90 * 60 * 1000

  return (
    <div
      onClick={() => onSelect && onSelect(listing)}
      className={`cursor-pointer rounded-2xl border bg-white p-4 transition ${
        selected
          ? 'border-emerald-500 ring-2 ring-emerald-500/20 shadow-md'
          : 'border-slate-200 hover:border-slate-300 shadow-sm'
      }`}
    >
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold uppercase tracking-wide ${
                STATUS_BADGE[listing.status] || STATUS_BADGE.available
              }`}
            >
              {listing.status.replace('_', ' ')}
            </span>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-700">
              {CATEGORY_LABELS[listing.food_category] || listing.food_category}
            </span>
            {listing.distance_km != null && (
              <span className="inline-flex items-center gap-1 text-xs font-medium text-blue-700">
                <MapPin className="h-3.5 w-3.5" />
                {listing.distance_km} km
              </span>
            )}
          </div>
          <h3 className="mt-2 text-base font-bold text-slate-900">{listing.title}</h3>
          <p className="text-sm font-medium text-slate-600">{listing.restaurant_name}</p>
        </div>

        <div
          className={`shrink-0 rounded-xl px-2.5 py-1.5 text-right text-xs font-semibold ${
            urgent ? 'bg-amber-50 text-amber-800' : 'bg-slate-50 text-slate-700'
          }`}
        >
          <div className="inline-flex items-center gap-1">
            <Clock className="h-3.5 w-3.5" />
            {countdown}
          </div>
        </div>
      </div>

      {listing.description && (
        <p className="mt-2 line-clamp-2 text-sm text-slate-600">{listing.description}</p>
      )}

      <div className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-xs text-slate-600">
        <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
          <Utensils className="h-3.5 w-3.5 text-emerald-600" />
          {listing.servings_count} servings
        </span>
        <span className="inline-flex items-center gap-1 font-semibold text-slate-800">
          <Package className="h-3.5 w-3.5 text-emerald-600" />
          {listing.estimated_weight_kg} kg
        </span>
        <span className="inline-flex items-center gap-1">
          <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
          {listing.dietary_tags}
        </span>
      </div>

      <div className="mt-3 flex items-center justify-between border-t border-slate-100 pt-3">
        <span className="truncate text-xs text-slate-500">{listing.restaurant_address}</span>
        {canClaim && listing.status === 'available' && (
          <button
            type="button"
            disabled={claiming}
            onClick={(e) => {
              e.stopPropagation()
              onClaim(listing)
            }}
            className="ml-3 shrink-0 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700 disabled:opacity-50"
          >
            {claiming ? 'Locking Batch...' : 'Claim Batch'}
          </button>
        )}
      </div>
    </div>
  )
}
