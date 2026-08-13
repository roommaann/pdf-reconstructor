import { useState, useEffect } from 'react'
import {
  History, Clock, FileText, Trash2, X, ChevronRight,
  ExternalLink, Layers, Sparkles, FolderOpen
} from 'lucide-react'
import { getDocumentHistory, deleteDocumentFromHistory, clearAllHistory } from '../services/historyStorage'

export default function HistoryDrawer({ isOpen, onClose, onSelectDocument, currentDocId }) {
  const [historyList, setHistoryList] = useState([])
  const [loading, setLoading] = useState(false)

  const loadHistory = async () => {
    setLoading(true)
    try {
      const items = await getDocumentHistory()
      setHistoryList(items)
    } finally {
      setLoading(false)
    }
  }

  useEffect(() => {
    if (isOpen) {
      loadHistory()
    }
  }, [isOpen])

  const handleDelete = async (e, id) => {
    e.stopPropagation()
    await deleteDocumentFromHistory(id)
    setHistoryList(prev => prev.filter(item => item.id !== id))
  }

  const handleClear = async () => {
    if (window.confirm('Clear all saved document history?')) {
      await clearAllHistory()
      setHistoryList([])
    }
  }

  const formatBytes = (bytes) => {
    if (!bytes) return '0 B'
    const k = 1024
    const sizes = ['B', 'KB', 'MB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return `${(bytes / Math.pow(k, i)).toFixed(1)} ${sizes[i]}`
  }

  const formatDate = (timestamp) => {
    if (!timestamp) return ''
    const d = new Date(timestamp)
    return d.toLocaleDateString([], { month: 'short', day: 'numeric', hour: '2-digit', minute: '2-digit' })
  }

  if (!isOpen) return null

  return (
    <div className="fixed inset-0 z-50 overflow-hidden animate-in">
      {/* Backdrop */}
      <div
        onClick={onClose}
        className="absolute inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
      />

      {/* Slide-over Drawer Panel */}
      <div className="absolute inset-y-0 right-0 max-w-full flex pl-10">
        <div className="w-screen max-w-md bg-surface-secondary border-l border-white/10 shadow-2xl flex flex-col">
          
          {/* Header */}
          <div className="p-4 border-b border-white/10 flex items-center justify-between bg-surface-DEFAULT">
            <div className="flex items-center gap-2.5">
              <div className="p-2 rounded-xl bg-brand-500/20 text-brand-400 border border-brand-500/30">
                <History size={18} />
              </div>
              <div>
                <h2 className="text-sm font-bold text-slate-100">Document History</h2>
                <p className="text-[11px] text-slate-400">Cached in local browser storage (IndexedDB)</p>
              </div>
            </div>

            <div className="flex items-center gap-1">
              {historyList.length > 0 && (
                <button
                  onClick={handleClear}
                  className="text-[11px] text-slate-400 hover:text-rose-400 px-2 py-1 rounded hover:bg-rose-500/10 transition-colors"
                  title="Clear all saved documents"
                >
                  Clear all
                </button>
              )}
              <button
                onClick={onClose}
                className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-white/10 transition-colors"
              >
                <X size={18} />
              </button>
            </div>
          </div>

          {/* List Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-3">
            {loading ? (
              <div className="flex flex-col items-center justify-center h-48 text-slate-400 text-xs gap-2">
                <div className="w-5 h-5 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
                Loading cached documents...
              </div>
            ) : historyList.length === 0 ? (
              <div className="text-center py-12 px-4 border border-dashed border-white/10 rounded-2xl">
                <Clock size={32} className="mx-auto text-slate-500 mb-3" />
                <p className="text-sm font-semibold text-slate-300 mb-1">No Document History Yet</p>
                <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed">
                  Uploaded and analyzed PDFs are automatically saved here for quick switching.
                </p>
              </div>
            ) : (
              historyList.map(item => {
                const isSelected = item.id === currentDocId
                return (
                  <div
                    key={item.id}
                    onClick={() => {
                      onSelectDocument(item.id)
                      onClose()
                    }}
                    className={`
                      p-3.5 rounded-xl border transition-all cursor-pointer group relative
                      ${isSelected
                        ? 'bg-brand-600/15 border-brand-500/50 shadow-md ring-1 ring-brand-500/20'
                        : 'bg-surface-tertiary/40 hover:bg-surface-tertiary/80 border-white/5 hover:border-brand-500/30'
                      }
                    `}
                  >
                    <div className="flex items-start justify-between gap-2 mb-2">
                      <div className="flex items-center gap-2 min-w-0">
                        <FileText size={16} className={isSelected ? 'text-brand-400' : 'text-slate-400'} />
                        <span className="text-xs font-semibold text-slate-200 truncate group-hover:text-white">
                          {item.name}
                        </span>
                      </div>
                      <button
                        onClick={(e) => handleDelete(e, item.id)}
                        className="opacity-0 group-hover:opacity-100 p-1 text-slate-400 hover:text-rose-400 rounded hover:bg-rose-500/10 transition-all"
                        title="Delete from history"
                      >
                        <Trash2 size={13} />
                      </button>
                    </div>

                    <div className="flex items-center gap-3 text-[10px] text-slate-400 font-mono">
                      <span>{item.pageCount} page{item.pageCount !== 1 ? 's' : ''}</span>
                      <span>•</span>
                      <span>{item.elementCount} elements</span>
                      {item.tableCount > 0 && (
                        <>
                          <span>•</span>
                          <span className="text-emerald-400 font-semibold">{item.tableCount} table{item.tableCount !== 1 ? 's' : ''}</span>
                        </>
                      )}
                      <span>•</span>
                      <span>{formatBytes(item.size)}</span>
                    </div>

                    <div className="mt-2.5 pt-2 border-t border-white/5 flex items-center justify-between text-[10px] text-slate-500">
                      <span>{formatDate(item.timestamp)}</span>
                      <span className="flex items-center gap-1 text-brand-400 group-hover:translate-x-0.5 transition-transform font-sans">
                        Load document <ChevronRight size={11} />
                      </span>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          {/* Footer Info */}
          <div className="p-3 bg-surface-DEFAULT border-t border-white/10 text-center text-[10px] text-slate-500 font-mono">
            <span>Powered by IndexedDB Client Storage</span>
          </div>

        </div>
      </div>
    </div>
  )
}
