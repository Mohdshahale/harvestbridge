import { useEffect, useState } from 'react'
import { analyticsApi } from '../api/client'
import AnalyticsPanel from '../components/AnalyticsPanel'

export default function ImpactPage() {
  const [data, setData] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    analyticsApi
      .overview()
      .then(setData)
      .finally(() => setLoading(false))
  }, [])

  return (
    <div className="mx-auto max-w-7xl space-y-6 px-4 py-8 sm:px-6">
      <div>
        <h1 className="text-2xl font-extrabold text-slate-900">Redistribution & Impact Analytics</h1>
        <p className="mt-1 text-sm text-slate-600">
          Verified meals rescued, commercial food waste diverted, and partner contributions across the network.
        </p>
      </div>

      {loading ? (
        <div className="rounded-2xl bg-white p-10 text-center text-sm text-slate-500">
          Aggregating rescue metrics...
        </div>
      ) : (
        <AnalyticsPanel data={data} />
      )}
    </div>
  )
}
