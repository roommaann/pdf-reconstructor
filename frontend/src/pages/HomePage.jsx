import { useNavigate } from 'react-router-dom'
import { useState } from 'react'
import UploadZone from '../components/UploadZone'
import {
  FileSearch, Layers, GitBranch, Table2, AlignLeft, Sparkles,
  Zap, Code2, ShieldCheck, Cpu, ArrowUpRight, Terminal, CheckCircle2, History
} from 'lucide-react'
import HistoryDrawer from '../components/HistoryDrawer'
import { loadDocumentFromHistory } from '../services/historyStorage'

const FEATURES = [
  {
    icon: FileSearch,
    title: 'Character & Span Coordinates',
    desc: 'Extracts exact bounding boxes, font weight matrices, size ratios, and multi-page geometry directly from raw PDF streams.',
    tag: 'PyMuPDF Engine'
  },
  {
    icon: Layers,
    title: 'Multi-Column Reading Order',
    desc: 'Spatial histogram gap analysis detects columns and re-orders fragmented text blocks into natural human reading flow.',
    tag: 'Spatial Heuristics'
  },
  {
    icon: GitBranch,
    title: 'Hierarchical Structure Tree',
    desc: 'Classifies Title, H1, H2, and H3 elements using deterministic font metrics, weights, and numbering patterns.',
    tag: 'Rule-Based Classifier'
  },
  {
    icon: AlignLeft,
    title: 'Lists & Item Detection',
    desc: 'Detects ordered and unordered list markers (•, -, 1., a.) and groups consecutive items into structured lists.',
    tag: 'Regex & Proximity'
  },
  {
    icon: Table2,
    title: 'Table Extraction to Excel',
    desc: 'Identifies tabular structures and reconstructs cells into downloadable CSV and multi-sheet Excel (.xlsx) files.',
    tag: 'Pandas + OpenPyXL'
  },
  {
    icon: Sparkles,
    title: 'RAG Assistant & Citations',
    desc: 'LLM chat powered by Groq Llama 3.1 that answers questions and cites exact bounding boxes on the PDF canvas.',
    tag: 'RAG Orchestration'
  },
]

const PIPELINE_STEPS = [
  { step: '01', title: 'Stream Extraction', desc: 'PyMuPDF extracts raw character spans with exact coordinates.' },
  { step: '02', title: 'Spatial Clustering', desc: 'Y-proximity and gap histograms group lines and detect columns.' },
  { step: '03', title: 'Layout Classification', desc: 'Rules & heuristics classify headings, lists, and tables.' },
  { step: '04', title: 'Export & RAG Chat', desc: 'Generates structured JSON, Markdown, Excel, and LLM context.' },
]

export default function HomePage() {
  const navigate = useNavigate()
  const [showHistory, setShowHistory] = useState(false)

  const handleUpload = (f) => {
    navigate('/viewer', { state: { file: f } })
  }

  const handleSelectHistoryDoc = async (id) => {
    const saved = await loadDocumentFromHistory(id)
    if (saved) {
      navigate('/viewer', { state: { file: saved.file } })
    }
  }

  return (
    <div className="min-h-screen flex flex-col bg-surface text-slate-100 selection:bg-brand-500 selection:text-white">
      {/* Top Header Navigation */}
      <nav className="sticky top-0 z-40 bg-surface/90 backdrop-blur-md border-b border-white/10 px-6 py-3.5 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-8 h-8 bg-brand-500 rounded-lg flex items-center justify-center text-white shadow-sm font-bold">
            <FileSearch size={16} />
          </div>
          <div className="flex items-center gap-2">
            <span className="font-semibold text-sm tracking-tight text-white">
              PDF Reconstructor
            </span>
            <span className="text-[10px] font-mono font-medium px-2 py-0.5 rounded bg-surface-tertiary text-slate-400 border border-white/5">
              v1.2.0
            </span>
          </div>
        </div>

        <div className="flex items-center gap-3 text-xs font-mono text-slate-400">
          <button
            onClick={() => setShowHistory(true)}
            className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1.5"
            title="Open cached document history"
          >
            <History size={13} className="text-brand-400" />
            <span className="font-sans">History</span>
          </button>
          <a
            href={`${import.meta.env.VITE_API_URL || 'http://localhost:8000'}/docs`}
            target="_blank"
            rel="noreferrer"
            className="btn-secondary py-1.5 px-3 text-xs flex items-center gap-1 hover:text-white"
          >
            <Terminal size={13} />
            API Docs
            <ArrowUpRight size={12} />
          </a>
        </div>
      </nav>

      {/* Hero Section */}
      <header className="pt-14 pb-16 px-6 max-w-5xl mx-auto w-full flex flex-col items-center text-center">
        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-surface-secondary border border-white/10 text-slate-300 text-xs font-medium mb-6">
          <span className="w-2 h-2 rounded-full bg-brand-500" />
          <span>Full-Stack Document Intelligence Engine</span>
        </div>

        <h1 className="text-3xl sm:text-5xl font-bold tracking-tight text-white mb-4 max-w-3xl leading-tight">
          Reconstruct Unstructured PDFs into <br className="hidden sm:inline" />
          <span className="text-brand-400">Clean Semantic Data</span>
        </h1>

        <p className="text-sm sm:text-base text-slate-400 max-w-2xl mb-8 leading-relaxed">
          Extract hierarchical headings, multi-column reading orders, lists, and tables with exact bounding boxes, confidence scoring, Excel exports, and RAG AI assistant.
        </p>

        {/* Main Drag-and-Drop Area */}
        <div className="w-full max-w-2xl panel-surface p-6 sm:p-7 shadow-xl">
          <UploadZone onUpload={handleUpload} />
        </div>
      </header>

      {/* Pipeline Steps */}
      <section className="border-y border-white/5 bg-surface-secondary/50 py-10 px-6">
        <div className="max-w-5xl mx-auto">
          <p className="text-xs font-mono font-semibold uppercase tracking-wider text-slate-500 mb-6 text-center">
            Pipeline Architecture
          </p>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {PIPELINE_STEPS.map((s) => (
              <div key={s.step} className="p-4 rounded-lg bg-surface border border-white/5">
                <span className="text-xs font-mono font-bold text-brand-400 mb-1 block">{s.step}</span>
                <h4 className="text-xs font-semibold text-white mb-1">{s.title}</h4>
                <p className="text-[11px] text-slate-400 leading-normal">{s.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="px-6 py-14 max-w-5xl mx-auto w-full flex-1">
        <div className="mb-8 text-center sm:text-left">
          <h2 className="text-xl font-bold text-white tracking-tight mb-1">
            Core Technical Capabilities
          </h2>
          <p className="text-xs text-slate-400">
            Engineered with spatial heuristics and rules-based layout classification.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {FEATURES.map((f) => {
            const Icon = f.icon
            return (
              <div
                key={f.title}
                className="card-clean p-5 flex flex-col justify-between gap-4 group"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="p-2 bg-surface-tertiary text-slate-300 rounded-lg group-hover:text-brand-400 transition-colors">
                      <Icon size={16} />
                    </div>
                    <span className="text-[10px] font-mono text-slate-400 px-2 py-0.5 rounded bg-surface border border-white/5">
                      {f.tag}
                    </span>
                  </div>
                  <h3 className="font-semibold text-white text-sm mb-1.5">
                    {f.title}
                  </h3>
                  <p className="text-xs text-slate-400 leading-relaxed">
                    {f.desc}
                  </p>
                </div>
              </div>
            )
          })}
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t border-white/5 py-6 px-6 text-center text-xs text-slate-500 font-mono">
        PDF Reconstructor · Built with React 18, FastAPI, PyMuPDF, Pandas & Groq
      </footer>

      {/* Document History Drawer */}
      <HistoryDrawer
        isOpen={showHistory}
        onClose={() => setShowHistory(false)}
        onSelectDocument={handleSelectHistoryDoc}
      />
    </div>
  )
}
