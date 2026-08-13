import { useCallback, useState } from 'react'
import { Upload, FileText, AlertCircle, Sparkles, ArrowRight, Layers } from 'lucide-react'
import { SAMPLES, getSampleFile } from '../utils/samplePDFs'

export default function UploadZone({ onUpload, disabled }) {
  const [dragging, setDragging] = useState(false)
  const [dragError, setDragError] = useState('')

  const handleFile = useCallback((file) => {
    if (!file) return
    if (!file.name.toLowerCase().endsWith('.pdf')) {
      setDragError('Only PDF documents (.pdf) are supported.')
      return
    }
    if (file.size > 50 * 1024 * 1024) {
      setDragError('File size exceeds the 50 MB limit.')
      return
    }
    setDragError('')
    onUpload(file)
  }, [onUpload])

  const onDrop = useCallback((e) => {
    e.preventDefault()
    setDragging(false)
    const file = e.dataTransfer.files[0]
    handleFile(file)
  }, [handleFile])

  const onDragOver = (e) => { e.preventDefault(); setDragging(true) }
  const onDragLeave = () => setDragging(false)

  const onInputChange = (e) => {
    handleFile(e.target.files[0])
    e.target.value = ''
  }

  const handleSampleClick = (sampleId) => {
    const sampleFile = getSampleFile(sampleId)
    onUpload(sampleFile)
  }

  return (
    <div className="w-full flex flex-col gap-6">
      {/* Main Drag & Drop Zone */}
      <label
        className={`
          relative flex flex-col items-center justify-center w-full h-72 rounded-2xl
          border-2 border-dashed transition-all duration-300 cursor-pointer overflow-hidden
          ${dragging
            ? 'border-brand-400 bg-brand-500/10 scale-[1.01] border-glow'
            : 'border-white/15 hover:border-brand-500/60 hover:bg-surface-secondary/70 bg-surface-secondary/40'
          }
          ${disabled ? 'opacity-50 cursor-not-allowed' : ''}
        `}
        onDrop={onDrop}
        onDragOver={onDragOver}
        onDragLeave={onDragLeave}
      >
        <input
          type="file"
          accept=".pdf"
          className="hidden"
          onChange={onInputChange}
          disabled={disabled}
          id="pdf-upload-input"
        />

        {/* Ambient background glow inside dropzone */}
        <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-48 h-48 bg-brand-500/10 rounded-full blur-3xl pointer-events-none" />

        <div className="relative z-10 flex flex-col items-center gap-4 text-center px-8">
          <div className={`
            p-4 rounded-2xl transition-all duration-300 shadow-xl
            ${dragging
              ? 'bg-brand-500 text-white scale-110 shadow-brand-500/50'
              : 'bg-surface-tertiary/80 text-brand-400 border border-white/10'
            }
          `}>
            {dragging ? (
              <FileText size={36} className="animate-bounce" />
            ) : (
              <Upload size={36} />
            )}
          </div>

          <div>
            <p className="text-lg font-bold text-slate-100 mb-1">
              {dragging ? 'Drop PDF file to begin analysis' : 'Upload your PDF Document'}
            </p>
            <p className="text-xs md:text-sm text-slate-400 max-w-sm">
              Drag & drop your PDF file here, or{' '}
              <span className="text-brand-400 font-semibold underline underline-offset-4 hover:text-brand-300">
                browse from computer
              </span>
            </p>
            <p className="text-[11px] text-slate-500 font-mono mt-3">
              Supports standard vector & scanned text PDFs · Max 50 MB
            </p>
          </div>
        </div>
      </label>

      {dragError && (
        <div className="flex items-center gap-2 px-4 py-3 bg-rose-500/10 border border-rose-500/30 rounded-xl text-rose-400 text-xs font-medium animate-in">
          <AlertCircle size={16} className="flex-shrink-0" />
          <span>{dragError}</span>
        </div>
      )}

      {/* Preset Sample Documents for Fast Live Testing */}
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
            <Sparkles size={13} className="text-brand-400" />
            Or try with immediate sample PDF presets
          </span>
          <span className="text-[11px] text-slate-500">Instant test</span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          {SAMPLES.map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => handleSampleClick(s.id)}
              disabled={disabled}
              className="glass-card p-3.5 text-left flex flex-col justify-between gap-2 group hover:border-brand-500/40"
            >
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-mono font-bold uppercase tracking-wider px-2 py-0.5 rounded-full bg-brand-500/15 text-brand-300 border border-brand-500/25">
                  {s.badge}
                </span>
                <ArrowRight size={14} className="text-slate-500 group-hover:text-brand-400 group-hover:translate-x-0.5 transition-all" />
              </div>
              <div>
                <p className="text-xs font-semibold text-slate-200 group-hover:text-white transition-colors truncate">
                  {s.title}
                </p>
                <p className="text-[11px] text-slate-400 line-clamp-2 mt-1 leading-relaxed">
                  {s.description}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </div>
  )
}
