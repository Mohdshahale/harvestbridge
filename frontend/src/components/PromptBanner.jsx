import { BellRing, Check, PlusCircle, X } from 'lucide-react'

export default function PromptBanner({ prompts = [], onLogSurplus, onDismiss }) {
  const pending = prompts.filter((p) => p.status === 'pending')
  if (pending.length === 0) return null

  const active = pending[0]

  return (
    <div className="rounded-2xl border border-amber-300 bg-gradient-to-r from-amber-50 to-orange-50 p-4 shadow-sm">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-amber-500 text-white">
            <BellRing className="h-5 w-5" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs font-bold uppercase tracking-wider text-amber-800">
                Automated Closing-Time Prompt
              </span>
              <span className="rounded-full bg-amber-200/80 px-2 py-0.5 text-[11px] font-semibold text-amber-900">
                Closes {active.scheduled_closing_time}
              </span>
            </div>
            <p className="mt-1 text-sm font-medium text-slate-800">{active.message}</p>
          </div>
        </div>

        <div className="flex shrink-0 items-center gap-2">
          <button
            onClick={() => onLogSurplus(active)}
            className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-semibold text-white shadow-sm hover:bg-emerald-700"
          >
            <PlusCircle className="h-4 w-4" />
            Log Surplus Now
          </button>
          <button
            onClick={() => onDismiss(active.id, 'acknowledged')}
            title="Mark as handled (no surplus today)"
            className="inline-flex items-center gap-1 rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-amber-100"
          >
            <Check className="h-3.5 w-3.5" />
            No Surplus
          </button>
          <button
            onClick={() => onDismiss(active.id, 'dismissed')}
            title="Dismiss"
            className="rounded-lg p-1.5 text-slate-500 hover:bg-amber-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>
      </div>
    </div>
  )
}
