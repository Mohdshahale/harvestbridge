import { Leaf, PackageCheck, Scale, Sparkles, UtensilsCrossed } from 'lucide-react'

export default function AnalyticsPanel({ data }) {
  if (!data) return null

  const cards = [
    {
      label: 'Meals Rescued',
      value: data.total_meals_rescued.toLocaleString(),
      sub: `${data.picked_up_batches} verified handoffs`,
      icon: UtensilsCrossed,
      tone: 'bg-emerald-50 text-emerald-700',
    },
    {
      label: 'Food Waste Diverted',
      value: `${data.total_waste_diverted_kg} kg`,
      sub: 'Kept out of landfills',
      icon: Scale,
      tone: 'bg-blue-50 text-blue-700',
    },
    {
      label: 'Estimated CO2e Avoided',
      value: `${data.estimated_co2_saved_kg} kg`,
      sub: '2.5 kg CO2e per kg diverted',
      icon: Leaf,
      tone: 'bg-teal-50 text-teal-700',
    },
    {
      label: 'Live Network Activity',
      value: `${data.active_listings} open`,
      sub: `${data.claimed_listings} awaiting pickup • ${data.expired_listings} expired`,
      icon: PackageCheck,
      tone: 'bg-amber-50 text-amber-700',
    },
  ]

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((card) => {
          const Icon = card.icon
          return (
            <div key={card.label} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold uppercase tracking-wider text-slate-500">
                  {card.label}
                </span>
                <div className={`flex h-9 w-9 items-center justify-center rounded-xl ${card.tone}`}>
                  <Icon className="h-4 w-4" />
                </div>
              </div>
              <div className="mt-3 text-2xl font-extrabold text-slate-900">{card.value}</div>
              <div className="mt-1 text-xs text-slate-500">{card.sub}</div>
            </div>
          )
        })}
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Top Donor Kitchens</h3>
            <span className="text-xs text-slate-500">
              {data.participating_restaurants} registered kitchens
            </span>
          </div>
          <div className="mt-4 space-y-3">
            {data.top_restaurants.length === 0 ? (
              <p className="text-sm text-slate-500">No completed rescues recorded yet.</p>
            ) : (
              data.top_restaurants.map((r) => (
                <div
                  key={r.name}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-800">{r.name}</div>
                    <div className="text-xs text-slate-500">{r.rescued_batches} batches handed off</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-emerald-700">{r.servings_rescued} meals</div>
                    <div className="text-xs text-slate-500">{r.weight_kg_diverted} kg</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-bold text-slate-900">Top Welfare Partners</h3>
            <span className="text-xs text-slate-500">
              {data.participating_welfare_partners} verified partners
            </span>
          </div>
          <div className="mt-4 space-y-3">
            {data.top_welfare_partners.length === 0 ? (
              <p className="text-sm text-slate-500">No completed pickups recorded yet.</p>
            ) : (
              data.top_welfare_partners.map((w) => (
                <div
                  key={w.name}
                  className="flex items-center justify-between rounded-xl bg-slate-50 px-3.5 py-2.5"
                >
                  <div>
                    <div className="text-sm font-semibold text-slate-800">{w.name}</div>
                    <div className="text-xs text-slate-500">{w.rescued_batches} pickups completed</div>
                  </div>
                  <div className="text-right">
                    <div className="text-sm font-bold text-blue-700">{w.servings_rescued} meals</div>
                    <div className="text-xs text-slate-500">{w.weight_kg_diverted} kg</div>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {data.category_breakdown.length > 0 && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
          <div className="flex items-center gap-2">
            <Sparkles className="h-4 w-4 text-emerald-600" />
            <h3 className="text-sm font-bold text-slate-900">Rescued Food Breakdown by Category</h3>
          </div>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {data.category_breakdown.map((cat) => (
              <div key={cat.category} className="rounded-xl border border-slate-100 bg-slate-50 p-3.5">
                <div className="text-xs font-semibold uppercase tracking-wide text-slate-500">
                  {cat.category.replace('_', ' ')}
                </div>
                <div className="mt-1 text-lg font-bold text-slate-900">
                  {cat.servings_rescued} meals
                </div>
                <div className="text-xs text-slate-600">
                  {cat.weight_kg_diverted} kg • {cat.listings_count} batches
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  )
}
