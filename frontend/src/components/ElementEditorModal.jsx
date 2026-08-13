import { useState, useEffect } from 'react'
import { X, Check, Trash2, Edit3, Sparkles } from 'lucide-react'

const ELEMENT_TYPES = [
  { id: 'title', label: 'Title', color: 'amber' },
  { id: 'heading', label: 'Heading', color: 'indigo' },
  { id: 'paragraph', label: 'Paragraph', color: 'slate' },
  { id: 'list', label: 'List Item', color: 'emerald' },
  { id: 'table', label: 'Table Block', color: 'cyan' },
]

export default function ElementEditorModal({ element, isOpen, onClose, onSave, onDelete }) {
  const [text, setText] = useState('')
  const [type, setType] = useState('paragraph')
  const [level, setLevel] = useState(1)
  const [confidence, setConfidence] = useState(0.85)

  useEffect(() => {
    if (element) {
      setText(element.text || '')
      setType(element.type || 'paragraph')
      setLevel(element.level || 1)
      setConfidence(element.confidence ?? 0.85)
    }
  }, [element])

  if (!isOpen || !element) return null

  const handleSave = () => {
    onSave(element.id, {
      text,
      type,
      level: type === 'heading' ? parseInt(level) : undefined,
      confidence: parseFloat(confidence),
    })
    onClose()
  }

  const handleDelete = () => {
    if (window.confirm('Are you sure you want to delete this element from the document structure?')) {
      onDelete(element.id)
      onClose()
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in">
      <div className="w-full max-w-lg glass-panel p-6 shadow-2xl border border-white/15 rounded-2xl flex flex-col gap-5">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-white/10 pb-4">
          <div className="flex items-center gap-2.5">
            <div className="p-2 bg-brand-500/20 rounded-lg text-brand-400">
              <Edit3 size={18} />
            </div>
            <div>
              <h3 className="font-semibold text-slate-100 text-base">Edit Structure Element</h3>
              <p className="text-xs text-slate-400 font-mono">ID: {element.id} · Page {element.page}</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/10 transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <div className="flex flex-col gap-4">
          {/* Element Type Picker */}
          <div>
            <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block mb-2">
              Classification Type
            </label>
            <div className="grid grid-cols-3 sm:grid-cols-5 gap-2">
              {ELEMENT_TYPES.map((t) => (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setType(t.id)}
                  className={`
                    px-2.5 py-2 rounded-lg text-xs font-medium border transition-all text-center capitalize
                    ${type === t.id
                      ? 'bg-brand-600/30 border-brand-500 text-brand-300 shadow-md shadow-brand-500/20'
                      : 'bg-surface-tertiary/40 border-white/5 text-slate-400 hover:border-white/20 hover:text-slate-200'
                    }
                  `}
                >
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Heading Level (if heading) */}
          {type === 'heading' && (
            <div className="animate-in">
              <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block mb-2">
                Heading Level
              </label>
              <div className="flex items-center gap-2">
                {[1, 2, 3, 4, 5, 6].map((h) => (
                  <button
                    key={h}
                    type="button"
                    onClick={() => setLevel(h)}
                    className={`
                      flex-1 py-1.5 rounded-lg text-xs font-bold font-mono border transition-all
                      ${level === h
                        ? 'bg-indigo-600/40 border-indigo-400 text-indigo-200'
                        : 'bg-surface-tertiary/40 border-white/5 text-slate-400 hover:text-slate-200'
                      }
                    `}
                  >
                    H{h}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Text Content Area */}
          <div>
            <label className="text-xs font-semibold text-slate-300 uppercase tracking-wider block mb-2">
              Reconstructed Text Content
            </label>
            <textarea
              rows={4}
              value={text}
              onChange={(e) => setText(e.target.value)}
              className="w-full p-3 rounded-xl bg-surface-tertiary/60 border border-white/10 text-slate-100 text-sm focus:outline-none focus:border-brand-500 focus:ring-1 focus:ring-brand-500 font-mono leading-relaxed"
              placeholder="Enter element text..."
            />
          </div>

          {/* Confidence Slider */}
          <div>
            <div className="flex items-center justify-between text-xs mb-1.5">
              <span className="font-semibold text-slate-300 uppercase tracking-wider flex items-center gap-1">
                <Sparkles size={12} className="text-amber-400" />
                Confidence Score
              </span>
              <span className="font-mono text-slate-300 font-bold">{Math.round(confidence * 100)}%</span>
            </div>
            <input
              type="range"
              min="0"
              max="1"
              step="0.05"
              value={confidence}
              onChange={(e) => setConfidence(parseFloat(e.target.value))}
              className="w-full accent-brand-500 cursor-pointer h-1.5 bg-surface-tertiary rounded-lg"
            />
          </div>
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between border-t border-white/10 pt-4 mt-1">
          <button
            type="button"
            onClick={handleDelete}
            className="flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-rose-400 hover:text-rose-300 hover:bg-rose-500/10 rounded-lg transition-colors"
          >
            <Trash2 size={14} />
            Delete Element
          </button>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="btn-secondary"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="btn-primary"
            >
              <Check size={14} />
              Save Changes
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
