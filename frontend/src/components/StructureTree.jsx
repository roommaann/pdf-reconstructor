import { useState, useMemo } from 'react'
import { ChevronDown, ChevronRight, Search, Filter, Layers, SlidersHorizontal } from 'lucide-react'
import ElementCard from './ElementCard'

const FILTER_TYPES = [
  { id: 'all', label: 'All' },
  { id: 'heading', label: 'Headings' },
  { id: 'paragraph', label: 'Paragraphs' },
  { id: 'list', label: 'Lists' },
  { id: 'table', label: 'Tables' },
]

export default function StructureTree({ elements, selectedElement, onSelect, onEditElement }) {
  const [searchQuery, setSearchQuery] = useState('')
  const [activeFilter, setActiveFilter] = useState('all')

  const filteredElements = useMemo(() => {
    if (!elements) return []
    return elements.filter((el) => {
      // Type Filter
      if (activeFilter === 'heading' && el.type !== 'heading' && el.type !== 'title') return false
      if (activeFilter === 'paragraph' && el.type !== 'paragraph') return false
      if (activeFilter === 'list' && el.type !== 'list') return false
      if (activeFilter === 'table' && el.type !== 'table') return false

      // Search Query
      if (searchQuery.trim()) {
        const q = searchQuery.toLowerCase()
        const matchText = (el.text || '').toLowerCase().includes(q)
        const matchType = (el.type || '').toLowerCase().includes(q)
        return matchText || matchType
      }
      return true
    })
  }, [elements, activeFilter, searchQuery])

  if (!elements || elements.length === 0) {
    return (
      <div className="text-slate-500 text-xs text-center py-12 flex flex-col items-center gap-2">
        <Layers size={24} className="opacity-40" />
        <span>No document elements detected yet.</span>
      </div>
    )
  }

  // Group filtered elements by page
  const byPage = filteredElements.reduce((acc, el) => {
    const p = el.page || 1
    if (!acc[p]) acc[p] = []
    acc[p].push(el)
    return acc
  }, {})

  return (
    <div className="flex flex-col gap-3 h-full">
      {/* Search & Filter Controls */}
      <div className="flex flex-col gap-2 flex-shrink-0">
        {/* Search Input */}
        <div className="relative">
          <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search element text..."
            className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-surface-DEFAULT border border-white/10 text-xs text-slate-200 focus:outline-none focus:border-brand-500 placeholder:text-slate-500"
          />
          {searchQuery && (
            <button
              onClick={() => setSearchQuery('')}
              className="absolute right-2.5 top-1/2 -translate-y-1/2 text-xs text-slate-500 hover:text-slate-300"
            >
              ×
            </button>
          )}
        </div>

        {/* Filter Chips */}
        <div className="flex items-center gap-1 overflow-x-auto pb-1 scrollbar-none">
          {FILTER_TYPES.map((f) => (
            <button
              key={f.id}
              onClick={() => setActiveFilter(f.id)}
              className={`
                px-2.5 py-1 rounded-md text-[11px] font-medium transition-all whitespace-nowrap
                ${activeFilter === f.id
                  ? 'bg-brand-600/30 text-brand-300 border border-brand-500/40'
                  : 'bg-surface-DEFAULT text-slate-400 hover:text-slate-200 border border-white/5'
                }
              `}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Tree Content */}
      <div className="flex-1 overflow-y-auto flex flex-col gap-2 pr-1">
        {Object.keys(byPage).length === 0 ? (
          <div className="text-center text-xs text-slate-500 py-8">
            No matching elements found.
          </div>
        ) : (
          Object.entries(byPage).map(([page, pageElements]) => (
            <PageGroup
              key={page}
              page={parseInt(page)}
              elements={pageElements}
              selectedElement={selectedElement}
              onSelect={onSelect}
              onEdit={onEditElement}
            />
          ))
        )}
      </div>
    </div>
  )
}

function PageGroup({ page, elements, selectedElement, onSelect, onEdit }) {
  const [open, setOpen] = useState(true)

  return (
    <div className="animate-in flex flex-col gap-1">
      <button
        onClick={() => setOpen(o => !o)}
        className="flex items-center gap-2 w-full px-2.5 py-1.5 rounded-lg
                   text-slate-400 hover:text-slate-200 hover:bg-white/5
                   text-xs font-bold uppercase tracking-wider transition-colors"
      >
        {open ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
        Page {page}
        <span className="ml-auto bg-surface-DEFAULT border border-white/10 text-slate-400 px-2 py-0.5 rounded-full text-[10px] font-mono">
          {elements.length} items
        </span>
      </button>

      {open && (
        <div className="flex flex-col gap-1.5 pl-2">
          {elements.map(elem => (
            <ElementCard
              key={elem.id}
              element={elem}
              isSelected={selectedElement?.id === elem.id}
              onClick={() => onSelect(elem)}
              onEdit={onEdit}
            />
          ))}
        </div>
      )}
    </div>
  )
}
