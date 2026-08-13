import { useState, useEffect } from 'react'
import { Download, Copy, CheckCheck, Code2, FileText, FileCode, Eye, Sparkles, Table, FileSpreadsheet, Sheet } from 'lucide-react'
import { Prism as SyntaxHighlighter } from 'react-syntax-highlighter'
import { vscDarkPlus } from 'react-syntax-highlighter/dist/esm/styles/prism'
import { exportTableFile } from '../services/api'

const TABS = [
  { id: 'markdown', label: 'Markdown', icon: FileText, lang: 'markdown' },
  { id: 'html',     label: 'HTML',     icon: FileCode, lang: 'html' },
  { id: 'json',     label: 'JSON Tree',icon: Code2,    lang: 'json' },
  { id: 'preview',  label: 'Live Preview', icon: Eye,  lang: 'preview' },
]

export default function ExportPanel({ result, file, onExport }) {
  const [activeTab, setActiveTab] = useState('markdown')
  const [contents, setContents] = useState({ json: null, html: null, markdown: null })
  const [loading, setLoading] = useState({})
  const [copied, setCopied] = useState(false)
  const [tableExporting, setTableExporting] = useState({})

  // Client-side fallback generator if backend export endpoint hasn't loaded yet or after inline edits
  const clientMarkdown = useClientMarkdownGenerator(result)
  const clientHTML = useClientHTMLGenerator(result)

  const tableCount = result?.elements?.filter(e => e.type === 'table').length || 0

  useEffect(() => {
    if (result) {
      setContents(prev => ({
        ...prev,
        json: JSON.stringify(result, null, 2),
        markdown: clientMarkdown,
        html: clientHTML,
      }))
    }
  }, [result, clientMarkdown, clientHTML])

  const loadTab = async (tabId) => {
    setActiveTab(tabId)
    if (tabId === 'preview' || tabId === 'json') return
    if (contents[tabId]) return

    setLoading(prev => ({ ...prev, [tabId]: true }))
    try {
      const data = await onExport(tabId)
      if (data) {
        setContents(prev => ({ ...prev, [tabId]: data }))
      }
    } finally {
      setLoading(prev => ({ ...prev, [tabId]: false }))
    }
  }

  const currentContent = contents[activeTab === 'preview' ? 'markdown' : activeTab] || ''
  const currentTab = TABS.find(t => t.id === activeTab)

  const copyToClipboard = async () => {
    await navigator.clipboard.writeText(currentContent)
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }

  const download = () => {
    const ext = activeTab === 'markdown' || activeTab === 'preview' ? 'md' : activeTab
    const mime = activeTab === 'json' ? 'application/json' :
                 activeTab === 'html' ? 'text/html' : 'text/markdown'
    const blob = new Blob([currentContent], { type: mime })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `reconstructed_document.${ext}`
    a.click()
    URL.revokeObjectURL(url)
  }

  const downloadTableExport = async (format) => {
    if (!file) return
    setTableExporting(prev => ({ ...prev, [format]: true }))
    try {
      const blob = await exportTableFile(file, format)
      const url = URL.createObjectURL(blob)
      const a = document.createElement('a')
      a.href = url
      const ext = format === 'excel' ? 'xlsx' : 'csv'
      a.download = `${file.name.replace('.pdf', '')}_tables.${ext}`
      a.click()
      URL.revokeObjectURL(url)
    } catch (err) {
      console.error('Table export error:', err)
      alert(`Export failed: ${err.response?.data?.detail || err.message}`)
    } finally {
      setTableExporting(prev => ({ ...prev, [format]: false }))
    }
  }

  return (
    <div className="flex flex-col h-full bg-surface-secondary/50">
      {/* Sub-header Tabs & Actions */}
      <div className="flex items-center justify-between border-b border-white/10 px-3 py-2 gap-2 flex-wrap bg-surface-secondary">
        <div className="flex items-center gap-1 overflow-x-auto">
          {TABS.map(tab => {
            const Icon = tab.icon
            return (
              <button
                key={tab.id}
                onClick={() => loadTab(tab.id)}
                className={`
                  flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium
                  transition-all duration-150 whitespace-nowrap
                  ${activeTab === tab.id
                    ? 'bg-brand-600/25 text-brand-300 border border-brand-500/40 shadow-sm'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-white/5'
                  }
                `}
              >
                <Icon size={13} />
                {tab.label}
              </button>
            )
          })}
        </div>

        <div className="flex items-center gap-1.5 ml-auto">
          <button
            onClick={copyToClipboard}
            disabled={!currentContent}
            className="btn-secondary flex items-center gap-1.5 text-xs py-1 px-2.5"
            title="Copy export content"
          >
            {copied ? <CheckCheck size={13} className="text-emerald-400" /> : <Copy size={13} />}
            {copied ? 'Copied' : 'Copy'}
          </button>
          <button
            onClick={download}
            disabled={!currentContent}
            className="btn-primary flex items-center gap-1.5 text-xs py-1 px-2.5"
            title="Download export file"
          >
            <Download size={13} />
            Export
          </button>
        </div>
      </div>

      {/* Table Export Banner */}
      {result && (
        <div className="flex-shrink-0 flex items-center justify-between gap-3 px-3 py-2.5 bg-surface-DEFAULT/60 border-b border-white/8">
          <div className="flex items-center gap-2">
            <div className="p-1 rounded-md bg-emerald-500/15">
              <Table size={13} className="text-emerald-400" />
            </div>
            <div>
              <p className="text-xs font-semibold text-slate-200">
                Table Data Export
                {tableCount > 0 && (
                  <span className="ml-2 text-[10px] font-normal bg-emerald-500/20 text-emerald-300 px-1.5 py-0.5 rounded-full">
                    {tableCount} table{tableCount !== 1 ? 's' : ''} found
                  </span>
                )}
              </p>
              <p className="text-[10px] text-slate-500">
                {tableCount === 0 ? 'No tables detected in this document.' : 'Download all table data as spreadsheet.'}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-1.5">
            <button
              onClick={() => downloadTableExport('csv')}
              disabled={!file || tableCount === 0 || tableExporting.csv}
              className="flex items-center gap-1.5 text-[11px] px-3 py-1.5 rounded-lg bg-slate-700/60 hover:bg-slate-700 border border-white/10 hover:border-emerald-500/40 text-slate-200 hover:text-emerald-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all font-medium"
              title="Download as CSV"
            >
              {tableExporting.csv ? (
                <span className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <Sheet size={12} />
              )}
              CSV
            </button>
            <button
              onClick={() => downloadTableExport('excel')}
              disabled={!file || tableCount === 0 || tableExporting.excel}
              className="flex items-center gap-1.5 text-[11px] px-3 py-1.5 rounded-lg bg-emerald-600/20 hover:bg-emerald-600/35 border border-emerald-500/30 hover:border-emerald-500/60 text-emerald-300 disabled:opacity-40 disabled:cursor-not-allowed transition-all font-medium"
              title="Download as Excel (.xlsx)"
            >
              {tableExporting.excel ? (
                <span className="w-3 h-3 border border-current border-t-transparent rounded-full animate-spin" />
              ) : (
                <FileSpreadsheet size={12} />
              )}
              Excel
            </button>
          </div>
        </div>
      )}

      {/* Content View */}
      <div className="flex-1 overflow-auto p-2">
        {loading[activeTab] ? (
          <div className="flex items-center justify-center h-full text-slate-400 text-xs gap-2">
            <div className="w-4 h-4 border-2 border-brand-500 border-t-transparent rounded-full animate-spin" />
            Generating reconstructed export...
          </div>
        ) : activeTab === 'preview' ? (
          <div className="p-4 rounded-xl bg-surface-DEFAULT border border-white/10 text-slate-200 text-xs space-y-4 font-sans leading-relaxed">
            <div className="flex items-center gap-2 pb-2 border-b border-white/10 text-[11px] text-slate-400 font-mono">
              <Sparkles size={13} className="text-brand-400" />
              <span>Formatted Document Preview (HTML / Markdown Render)</span>
            </div>
            <div
              className="prose prose-invert max-w-none text-slate-200 text-xs leading-relaxed space-y-3"
              dangerouslySetInnerHTML={{ __html: contents.html || '<p>No preview generated yet.</p>' }}
            />
          </div>
        ) : currentContent ? (
          <SyntaxHighlighter
            language={currentTab?.lang || 'text'}
            style={vscDarkPlus}
            customStyle={{
              margin: 0,
              padding: '1rem',
              background: '#0b0f17',
              borderRadius: '0.5rem',
              fontSize: '11px',
              lineHeight: '1.6',
              border: '1px solid rgba(255, 255, 255, 0.08)',
            }}
            wrapLongLines={false}
            showLineNumbers
          >
            {currentContent}
          </SyntaxHighlighter>
        ) : (
          <div className="flex items-center justify-center h-full text-slate-500 text-xs">
            No content available.
          </div>
        )}
      </div>
    </div>
  )
}

function useClientMarkdownGenerator(result) {
  if (!result || !result.elements) return ''
  return result.elements
    .map((el) => {
      if (el.type === 'title') return `# ${el.text}\n`
      if (el.type === 'heading') return `${'#'.repeat(el.level || 2)} ${el.text}\n`
      if (el.type === 'list') return `- ${el.text}`
      if (el.type === 'table') return `\`\`\`table\n${el.text}\n\`\`\``
      return el.text
    })
    .join('\n\n')
}

function useClientHTMLGenerator(result) {
  if (!result || !result.elements) return ''
  const htmlParts = result.elements.map((el) => {
    const safeText = (el.text || '').replace(/</g, '&lt;').replace(/>/g, '&gt;')
    if (el.type === 'title') return `<h1 style="color:#a5b4fc; font-size:1.5rem; font-weight:800; margin-bottom:0.75rem;">${safeText}</h1>`
    if (el.type === 'heading') {
      const lvl = Math.min(el.level || 2, 6)
      return `<h${lvl} style="color:#e2e8f0; font-weight:700; margin-top:1rem; margin-bottom:0.5rem;">${safeText}</h${lvl}>`
    }
    if (el.type === 'list') return `<li style="color:#cbd5e1; margin-left:1.25rem;">${safeText}</li>`
    if (el.type === 'table') return `<pre style="background:#1e2638; padding:0.75rem; border-radius:0.5rem; font-family:monospace; color:#38bdf8;">${safeText}</pre>`
    return `<p style="color:#94a3b8; line-height:1.6; margin-bottom:0.75rem;">${safeText}</p>`
  })
  return htmlParts.join('\n')
}
