import { useEffect, useState, useMemo } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { useDocumentAnalysis } from '../hooks/useDocumentAnalysis'
import PDFViewer from '../components/PDFViewer'
import StructureTree from '../components/StructureTree'
import ExportPanel from '../components/ExportPanel'
import AIChatPanel from '../components/AIChatPanel'
import UploadZone from '../components/UploadZone'
import ElementEditorModal from '../components/ElementEditorModal'
import ManualBoxModal from '../components/ManualBoxModal'
import HistoryDrawer from '../components/HistoryDrawer'
import { loadDocumentFromHistory } from '../services/historyStorage'
import {
  FileSearch, AlertTriangle, Loader2, ArrowLeft,
  LayoutPanelLeft, FileDown, Edit3, HelpCircle,
  Sparkles, Layers, CheckCircle2, Split, Bot, History, Plus
} from 'lucide-react'

const PANELS = [
  { id: 'structure', label: 'Structure', icon: LayoutPanelLeft },
  { id: 'export',    label: 'Exports',   icon: FileDown },
  { id: 'chat',      label: 'AI Chat',   icon: Bot },
]

export default function ViewerPage() {
  const location = useLocation()
  const navigate = useNavigate()
  const stateFile = location.state?.file

  const {
    status, progress, result, error,
    selectedElement, highlightedPage,
    file, currentDocId, exports,
    analyze, loadSavedDocument, addManualElement, selectElement, fetchExport, reset,
    updateElement, deleteElement,
    setHighlightedPage,
  } = useDocumentAnalysis()

  const [activePanel, setActivePanel] = useState('structure')
  const [currentPage, setCurrentPage] = useState(1)
  const [editingElement, setEditingElement] = useState(null)
  const [showShortcuts, setShowShortcuts] = useState(false)
  const [showHistory, setShowHistory] = useState(false)

  // Interactive annotation drawing mode
  const [isDrawingMode, setIsDrawingMode] = useState(false)
  const [pendingBox, setPendingBox] = useState(null)

  // Auto-analyze if a file was passed via navigation state
  useEffect(() => {
    if (stateFile && stateFile instanceof File) {
      analyze(stateFile)
    }
  }, [stateFile, analyze])

  // When an element is selected, jump to its page
  useEffect(() => {
    if (selectedElement?.page) {
      setCurrentPage(selectedElement.page)
    }
  }, [selectedElement])

  // Keyboard navigation
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return
      if (e.key === 'ArrowRight') {
        setCurrentPage((p) => Math.min(result?.page_count || 1, p + 1))
      } else if (e.key === 'ArrowLeft') {
        setCurrentPage((p) => Math.max(1, p - 1))
      } else if (e.key === '?') {
        setShowShortcuts((s) => !s)
      } else if (e.key === 'Escape') {
        setIsDrawingMode(false)
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [result])

  const handlePageChange = (p) => {
    setCurrentPage(p)
    setHighlightedPage(p)
  }

  const handleNewUpload = (f) => analyze(f)

  const handleReset = () => {
    reset()
    navigate('/')
  }

  // Jump to a cited element in the PDF viewer from the AI chat
  const handleCitationClick = (citation) => {
    if (citation?.page) {
      setCurrentPage(citation.page)
      setHighlightedPage(citation.page)
      setActivePanel('structure')
      if (citation.element_id && result?.elements) {
        const elem = result.elements.find(e => e.id === citation.element_id)
        if (elem) selectElement(elem)
      }
    }
  }

  // Load a document from history storage
  const handleSelectHistoryDoc = async (id) => {
    const saved = await loadDocumentFromHistory(id)
    if (saved) {
      loadSavedDocument(saved)
    }
  }

  // Handle finish drawing a bounding box
  const handleFinishDrawing = (bbox) => {
    setPendingBox(bbox)
    setIsDrawingMode(false)
  }

  const elements = result?.elements || []
  const warnings = result?.warnings || []
  const pageCount = result?.page_count || 0
  const totalElements = elements.length

  // Calculate Average Confidence Score
  const avgConfidence = useMemo(() => {
    if (!elements || elements.length === 0) return 0
    const sum = elements.reduce((acc, el) => acc + (el.confidence ?? 0.8), 0)
    return Math.round((sum / elements.length) * 100)
  }, [elements])

  return (
    <div className="h-screen flex flex-col overflow-hidden bg-surface text-slate-100 selection:bg-brand-500 selection:text-white">
      {/* Top Application Header */}
      <header className="flex items-center justify-between px-4 py-2.5 bg-surface-secondary border-b border-white/10 flex-shrink-0">
        <div className="flex items-center gap-3">
          <button
            onClick={handleReset}
            className="btn-secondary flex items-center gap-1.5 text-xs py-1.5 px-3"
          >
            <ArrowLeft size={14} />
            Back to Home
          </button>
          <div className="h-4 w-[1px] bg-white/10" />
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 bg-gradient-to-br from-pink-500 to-fuchsia-600 rounded-lg flex items-center justify-center shadow-md">
              <FileSearch size={14} className="text-white" />
            </div>
            <span className="font-bold text-sm text-slate-100 hidden sm:inline">PDF Reconstructor</span>
          </div>
        </div>

        {/* Status Metrics Badges */}
        <div className="flex items-center gap-3">
          {status === 'done' && (
            <div className="hidden md:flex items-center gap-2 text-xs">
              <StatBadge label="Pages" value={pageCount} />
              <StatBadge label="Elements" value={totalElements} />
              <div className="flex items-center gap-1 bg-surface-tertiary px-3 py-1 rounded-full border border-white/5">
                <Sparkles size={11} className="text-amber-400" />
                <span className="text-slate-400 text-[11px]">Avg Accuracy:</span>
                <span className="text-emerald-400 font-bold font-mono text-[11px]">{avgConfidence}%</span>
              </div>
            </div>
          )}

          {file && (
            <span className="text-xs text-slate-400 max-w-[180px] sm:max-w-[240px] truncate font-mono bg-surface-tertiary/40 px-2.5 py-1 rounded-md border border-white/5">
              {file.name}
            </span>
          )}

          {/* History Drawer Trigger */}
          <button
            onClick={() => setShowHistory(true)}
            className="btn-secondary flex items-center gap-1.5 text-xs py-1.5 px-3 text-slate-300 hover:text-white"
            title="Saved document history (IndexedDB)"
          >
            <History size={14} className="text-brand-400" />
            <span className="hidden sm:inline">History</span>
          </button>

          <button
            onClick={() => setShowShortcuts((s) => !s)}
            className="text-slate-400 hover:text-slate-200 p-1.5 rounded-lg hover:bg-white/5 transition-colors"
            title="Keyboard shortcuts (?)"
          >
            <HelpCircle size={16} />
          </button>
        </div>
      </header>

      {/* Main Content Layout */}
      {status === 'idle' || !file ? (
        <div className="flex-1 flex items-center justify-center p-8 bg-surface-DEFAULT">
          <div className="w-full max-w-xl glass-panel p-8 border-white/10 shadow-2xl">
            <p className="text-center text-slate-300 mb-6 text-sm font-semibold">Upload a PDF document to begin layout analysis</p>
            <UploadZone onUpload={handleNewUpload} />
          </div>
        </div>
      ) : status === 'uploading' || status === 'processing' ? (
        <LoadingState status={status} progress={progress} fileName={file?.name} />
      ) : status === 'error' ? (
        <ErrorState error={error} onReset={handleReset} />
      ) : (
        <div className="flex-1 flex overflow-hidden">
          {/* Left Main View: PDF Viewer */}
          <div className="flex-1 min-w-0 flex flex-col border-r border-white/10">
            <PDFViewer
              file={file}
              currentPage={currentPage}
              onPageChange={handlePageChange}
              elements={elements}
              selectedElement={selectedElement}
              onElementClick={selectElement}
              isDrawingMode={isDrawingMode}
              onToggleDrawingMode={() => setIsDrawingMode(m => !m)}
              onFinishDrawing={handleFinishDrawing}
            />
          </div>

          {/* Right Panel: Structure Tree + Exports + AI Chat */}
          <div className="w-80 xl:w-96 flex flex-col flex-shrink-0 bg-surface-secondary">
            {/* Panel Tab Selector Header */}
            <div className="flex items-center border-b border-white/10 px-2 py-2 gap-1 bg-surface-secondary">
              {PANELS.map(panel => {
                const Icon = panel.icon
                return (
                  <button
                    key={panel.id}
                    onClick={() => setActivePanel(panel.id)}
                    className={`
                      flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold
                      transition-all duration-150 flex-1 justify-center
                      ${activePanel === panel.id
                        ? 'bg-brand-600/25 text-brand-300 border border-brand-500/40 shadow-sm'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                      }
                    `}
                  >
                    <Icon size={14} />
                    {panel.label}
                  </button>
                )
              })}
            </div>

            {/* Panel Content Area */}
            <div className="flex-1 overflow-hidden flex flex-col">
              {activePanel === 'structure' ? (
                <div className="flex-1 overflow-y-auto p-3">
                  {warnings.length > 0 && (
                    <div className="mb-3 px-3 py-2 bg-amber-500/10 border border-amber-500/30 rounded-lg text-xs text-amber-300 flex items-start gap-2">
                      <AlertTriangle size={14} className="mt-0.5 flex-shrink-0" />
                      <span>{warnings[0]}</span>
                    </div>
                  )}
                  <StructureTree
                    elements={elements}
                    selectedElement={selectedElement}
                    onSelect={selectElement}
                    onEditElement={(elem) => setEditingElement(elem)}
                  />
                </div>
              ) : activePanel === 'export' ? (
                <ExportPanel
                  result={result}
                  file={file}
                  onExport={fetchExport}
                />
              ) : (
                <AIChatPanel
                  result={result}
                  file={file}
                  onCitationClick={handleCitationClick}
                />
              )}
            </div>

            {/* Selected Element Detail Inspector Footer */}
            {selectedElement && (
              <div className="border-t border-white/10 p-3 bg-surface-tertiary/40 flex-shrink-0 flex flex-col gap-2">
                <div className="flex items-center justify-between">
                  <span className="text-[10px] text-slate-400 font-bold uppercase tracking-wider">
                    Selected Element Inspector
                  </span>
                  <button
                    onClick={() => setEditingElement(selectedElement)}
                    className="flex items-center gap-1 text-xs text-brand-300 hover:text-white bg-brand-600/20 hover:bg-brand-600/40 px-2 py-0.5 rounded border border-brand-500/30 transition-colors"
                  >
                    <Edit3 size={11} />
                    Edit
                  </button>
                </div>

                <div className="flex items-center gap-2">
                  <span className="text-xs font-mono font-bold text-brand-400 capitalize">
                    {selectedElement.type}{selectedElement.level ? ` H${selectedElement.level}` : ''}
                  </span>
                  <span className="text-xs text-slate-400 font-mono">
                    Page {selectedElement.page} · {Math.round((selectedElement.confidence || 0.8) * 100)}% confidence
                  </span>
                </div>

                <p className="text-xs text-slate-200 line-clamp-2 leading-relaxed bg-surface-DEFAULT p-2 rounded border border-white/5">
                  {selectedElement.text}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* Inline Element Editor Modal */}
      {editingElement && (
        <ElementEditorModal
          element={editingElement}
          isOpen={!!editingElement}
          onClose={() => setEditingElement(null)}
          onSave={updateElement}
          onDelete={deleteElement}
        />
      )}

      {/* Manual Bounding Box Tagging Modal */}
      {pendingBox && (
        <ManualBoxModal
          isOpen={!!pendingBox}
          bbox={pendingBox}
          page={currentPage}
          onClose={() => setPendingBox(null)}
          onSave={addManualElement}
        />
      )}

      {/* Document History Drawer */}
      <HistoryDrawer
        isOpen={showHistory}
        onClose={() => setShowHistory(false)}
        onSelectDocument={handleSelectHistoryDoc}
        currentDocId={currentDocId}
      />

      {/* Keyboard Shortcuts Modal */}
      {showShortcuts && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/70 backdrop-blur-sm animate-in">
          <div className="w-full max-w-sm glass-panel p-5 border-white/15 rounded-2xl flex flex-col gap-4">
            <div className="flex items-center justify-between border-b border-white/10 pb-3">
              <h3 className="font-semibold text-slate-100 text-sm flex items-center gap-2">
                <HelpCircle size={16} className="text-brand-400" />
                Keyboard Shortcuts
              </h3>
              <button onClick={() => setShowShortcuts(false)} className="text-slate-400 hover:text-white text-xs">✕</button>
            </div>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Next Page</span>
                <kbd className="px-2 py-1 bg-surface-tertiary rounded font-mono text-[11px] border border-white/10 text-slate-300">Right Arrow →</kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Previous Page</span>
                <kbd className="px-2 py-1 bg-surface-tertiary rounded font-mono text-[11px] border border-white/10 text-slate-300">← Left Arrow</kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Toggle Shortcuts</span>
                <kbd className="px-2 py-1 bg-surface-tertiary rounded font-mono text-[11px] border border-white/10 text-slate-300">?</kbd>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-slate-300">Cancel Drawing Mode</span>
                <kbd className="px-2 py-1 bg-surface-tertiary rounded font-mono text-[11px] border border-white/10 text-slate-300">Esc</kbd>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

function StatBadge({ label, value }) {
  return (
    <div className="flex items-center gap-1.5 bg-surface-tertiary px-3 py-1 rounded-full border border-white/5">
      <span className="text-slate-400 text-[11px]">{label}:</span>
      <span className="text-slate-100 font-bold font-mono text-[11px]">{value}</span>
    </div>
  )
}

function LoadingState({ status, progress, fileName }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-6 px-8 bg-surface-DEFAULT">
      <div className="relative w-20 h-20">
        <div className="absolute inset-0 rounded-full border-4 border-surface-tertiary" />
        <div
          className="absolute inset-0 rounded-full border-4 border-brand-500 border-t-transparent animate-spin"
          style={{ animationDuration: '0.8s' }}
        />
        <div className="absolute inset-0 flex items-center justify-center">
          <Loader2 size={28} className="text-brand-400 animate-spin" />
        </div>
      </div>
      <div className="text-center">
        <p className="text-xl font-extrabold text-slate-100 mb-2">
          {status === 'uploading' ? 'Uploading PDF Document' : 'Analyzing Document Layout'}…
        </p>
        {fileName && (
          <p className="text-xs text-slate-400 font-mono mb-4 bg-surface-tertiary/50 px-3 py-1 rounded-full inline-block border border-white/5">
            {fileName}
          </p>
        )}
        <p className="text-xs text-slate-400 max-w-sm mx-auto leading-relaxed">
          {status === 'uploading'
            ? 'Sending document to FastAPI analysis server…'
            : 'Extracting character bounding boxes, detecting multi-column gaps, and classifying headings & tables…'
          }
        </p>
      </div>
      {progress > 0 && (
        <div className="w-64 h-1.5 bg-surface-tertiary rounded-full overflow-hidden">
          <div
            className="h-full bg-gradient-to-r from-brand-500 to-accent-cyan rounded-full transition-all duration-300"
            style={{ width: `${progress}%` }}
          />
        </div>
      )}
    </div>
  )
}

function ErrorState({ error, onReset }) {
  return (
    <div className="flex-1 flex flex-col items-center justify-center gap-4 px-8 bg-surface-DEFAULT">
      <div className="p-4 bg-rose-500/10 rounded-full border border-rose-500/20">
        <AlertTriangle size={40} className="text-rose-400" />
      </div>
      <div className="text-center">
        <p className="text-xl font-bold text-slate-100 mb-2">Analysis Execution Failed</p>
        <p className="text-xs text-slate-400 max-w-md bg-surface-tertiary/40 p-3 rounded-lg border border-white/5 font-mono">{error}</p>
      </div>
      <button onClick={onReset} className="btn-primary mt-2">
        Try Another PDF
      </button>
    </div>
  )
}
