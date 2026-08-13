import { Edit3, Sparkles } from 'lucide-react'

export default function ElementCard({ element, isSelected, onClick, onEdit }) {
  const { type, level, text, confidence, page } = element
  const confPct = Math.round((confidence || 0.8) * 100)

  const typeBadgeMap = {
    title: 'type-title',
    heading: 'type-heading',
    paragraph: 'type-paragraph',
    list: 'type-list',
    table: 'type-table',
  }

  return (
    <div
      onClick={onClick}
      className={`
        group relative p-3 rounded-xl border transition-all duration-200 cursor-pointer flex flex-col gap-2
        ${isSelected
          ? 'bg-brand-500/15 border-brand-500/60 shadow-lg shadow-brand-500/10 ring-1 ring-brand-500/30'
          : 'bg-surface-tertiary/30 hover:bg-surface-tertiary/60 border-white/5 hover:border-white/15'
        }
      `}
    >
      <div className="flex items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <span className={typeBadgeMap[type] || 'type-unknown'}>
            {type}{level ? ` H${level}` : ''}
          </span>
          <span className="text-[10px] text-slate-500 font-mono">
            p.{page}
          </span>
        </div>

        <div className="flex items-center gap-2">
          {/* Confidence Indicator */}
          <div className="flex items-center gap-1 bg-surface-DEFAULT px-2 py-0.5 rounded-full border border-white/5" title={`Confidence score: ${confPct}%`}>
            <Sparkles size={10} className={confPct > 80 ? 'text-emerald-400' : 'text-amber-400'} />
            <span className="text-[10px] font-mono text-slate-300 font-bold">{confPct}%</span>
          </div>

          {/* Quick Edit Button */}
          {onEdit && (
            <button
              onClick={(e) => {
                e.stopPropagation()
                onEdit(element)
              }}
              className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-brand-300 hover:bg-white/10 rounded-md transition-all"
              title="Edit element"
            >
              <Edit3 size={13} />
            </button>
          )}
        </div>
      </div>

      <p className="text-xs text-slate-300 line-clamp-2 leading-relaxed font-sans">
        {text || <span className="italic text-slate-500">[Empty block]</span>}
      </p>
    </div>
  )
}
