import { CheckCircle2, Copy, KeyRound, MapPin, Phone, X } from 'lucide-react'
import { useState } from 'react'

export default function ClaimPinModal({ claim, onClose }) {
  const [copied, setCopied] = useState(false)

  if (!claim) return null

  const copyPin = () => {
    navigator.clipboard?.writeText(claim.pickup_pin)
    setCopied(true)
    setTimeout(() => setCopied(false), 1800)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/60 p-4 backdrop-blur-sm">
      <div className="w-full max-w-md rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between">
          <div className="flex items-center gap-2.5 text-emerald-700">
            <CheckCircle2 className="h-6 w-6" />
            <h2 className="text-lg font-bold text-slate-900">Batch Atomically Reserved</h2>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <p className="mt-2 text-sm text-slate-600">
          Your pickup is locked exclusively for your organization. Present this 6-digit verification PIN
          at the kitchen to confirm custody handoff.
        </p>

        <div className="mt-5 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-center">
          <div className="inline-flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wider text-emerald-700">
            <KeyRound className="h-4 w-4" />
            Handoff Verification PIN
          </div>
          <div className="mt-2 font-mono text-4xl font-extrabold tracking-[0.25em] text-emerald-900">
            {claim.pickup_pin}
          </div>
          <button
            onClick={copyPin}
            className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-white px-3 py-1.5 text-xs font-semibold text-emerald-700 shadow-sm hover:bg-emerald-100"
          >
            <Copy className="h-3.5 w-3.5" />
            {copied ? 'Copied!' : 'Copy PIN'}
          </button>
        </div>

        <div className="mt-5 space-y-2 rounded-xl bg-slate-50 p-4 text-sm">
          <div className="font-semibold text-slate-900">{claim.listing_title}</div>
          <div className="text-slate-600">{claim.restaurant_name}</div>
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <MapPin className="h-3.5 w-3.5 text-slate-400" />
            {claim.restaurant_address}
          </div>
          <div className="flex items-center gap-1.5 text-xs text-slate-600">
            <Phone className="h-3.5 w-3.5 text-slate-400" />
            {claim.restaurant_phone}
          </div>
        </div>

        <button
          onClick={onClose}
          className="mt-5 w-full rounded-xl bg-slate-900 py-2.5 text-sm font-semibold text-white hover:bg-slate-800"
        >
          Done
        </button>
      </div>
    </div>
  )
}
