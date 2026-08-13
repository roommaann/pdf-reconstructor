import { useState } from 'react'
import { X, Check, Tag } from 'lucide-react'

const ELEMENT_TYPES = [
  { id: 'heading', label: 'Heading (H2)', level: 2, color: 'border-indigo-500 text-indigo-300' },
  { id: 'title', label: 'Document Title', level: 1, color: 'border-amber-500 text-amber-300' },
  { id: 'paragraph', label: 'Paragraph Text', level: null, color: 'border-slate-500 text-slate-300' },
  { id: 'table', label: 'Data Table', level: null, color: 'border-cyan-500 text-cyan-300' },
  { id: 'list', label: 'List Item', level: null, color: 'border-emerald-500 text-emerald-300' },
]

export default function ManualBoxModal({ isOpen, onClose, bbox, page, onSave }) {
  const [text, setText] = useState('')
  const [type, setType] = useState('heading')
  const [level, setLevel] = useState(2)

  if (!isOpen || !bbox) return null

  const handleSave = (e) => {
    e.preventDefault()
    if (!text.trim()) return

    const newElement = {
      id: `manual_${Date.now()}_${Math.random().toString(36).substring(2, 6)}`,
      page: page,
      type: type,
      level: type === 'heading' ? level : type === 'title' ? 1 : null,
      bbox: bbox,
      text: text.trim(),
      confidence: 1.0, // Manually verified by user
      isManual: true,
    }

    onSave(newElement)
    onClose()
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in">
      <div className="w-full max-w-md glass-panel p-5 border-white/15 rounded-2xl shadow-2xl flex flex-col gap-4">
        
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-3">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-brand-500/20 text-brand-400">
              <Tag size={16} />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-100">Tag Drawn Bounding Box</h3>
              <p className="text-[10px] text-slate-400 font-mono">
                Page {page} · [{bbox.map(n => Math.round(n)).join(', ')}]
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-white/10"
          >
            <X size={16} />
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          {/* Element Type Selection */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Semantic Classification
            </label>
            <div className="grid grid-cols-2 gap-2">
              {ELEMENT_TYPES.map(t => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => {
                    setType(t.id)
                    if (t.level) setLevel(t.level)
                  }}
                  className={`
                    flex items-center justify-between px-3 py-2 rounded-xl text-xs font-medium border transition-all text-left
                    ${type === t.id
                      ? 'bg-brand-600/30 border-brand-500 text-white ring-1 ring-brand-500/30'
                      : 'bg-surface-tertiary/40 border-white/5 text-slate-400 hover:text-slate-200 hover:bg-surface-tertiary'
                    }
                  `}
                >
                  <span>{t.label}</span>
                  {type === t.id && <Check size={12} className="text-brand-400" />}
                </button>
              ))}
            </div>
          </div>

          {/* Heading Level Selector (if heading) */}
          {type === 'heading' && (
            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Heading Level</label>
              <div className="flex gap-2">
                {[1, 2, 3, 4].map(lvl => (
                  <button
                    key={lvl}
                    type="button"
                    onClick={() => setLevel(lvl)}
                    className={`flex-1 py-1.5 rounded-lg text-xs font-mono font-bold border transition-all ${
                      level === lvl
                        ? 'bg-brand-600 border-brand-400 text-white'
                        : 'bg-surface-tertiary border-white/5 text-slate-400 hover:text-white'
                    }`}
                  >
                    H{lvl}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Text Content */}
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1">
              Text / Content in Selection
            </label>
            <textarea
              required
              rows={3}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder="Type or paste the text contained in this box..."
              className="w-full text-xs bg-surface-DEFAULT border border-white/10 focus:border-brand-500 rounded-xl p-3 text-slate-200 focus:outline-none placeholder:text-slate-500 font-sans leading-relaxed"
              autoFocus
            />
          </div>

          {/* Actions */}
          <div className="flex items-center justify-end gap-2 pt-2 border-t border-white/10">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary text-xs py-2 px-3"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={!text.trim()}
              className="btn-primary text-xs py-2 px-4 disabled:opacity-50"
            >
              Add to Document Structure
            </button>
          </div>
        </form>

      </div>
    </div>
  )
}
