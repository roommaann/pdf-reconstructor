export default function ConfidenceBar({ value = 0, compact = false }) {
  const pct = Math.round((value || 0) * 100)
  const color =
    pct >= 80 ? 'bg-emerald-500' :
    pct >= 60 ? 'bg-yellow-400' :
    'bg-red-400'

  if (compact) {
    return (
      <span className={`text-xs font-mono px-1.5 py-0.5 rounded ${
        pct >= 80 ? 'text-emerald-400 bg-emerald-500/10' :
        pct >= 60 ? 'text-yellow-400 bg-yellow-500/10' :
        'text-red-400 bg-red-500/10'
      }`}>
        {pct}%
      </span>
    )
  }

  return (
    <div className="flex items-center gap-2">
      <div className="flex-1 h-1.5 bg-surface-tertiary rounded-full overflow-hidden">
        <div
          className={`h-full rounded-full transition-all duration-500 ${color}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs font-mono text-slate-400 w-10 text-right">{pct}%</span>
    </div>
  )
}
