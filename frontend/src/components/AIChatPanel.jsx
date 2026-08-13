import { useState, useRef, useEffect } from 'react'
import { Send, Bot, User, Loader2, Key, Sparkles, ExternalLink, ChevronRight, AlertCircle, X } from 'lucide-react'
import { chatWithDocument } from '../services/api'

const SUGGESTED_QUESTIONS = [
  'What are the main topics covered in this document?',
  'Summarize the key findings or conclusions.',
  'What tables are present and what data do they show?',
  'What is the document structure (headings hierarchy)?',
]

export default function AIChatPanel({ result, file, onCitationClick }) {
  const [messages, setMessages] = useState([])
  const [input, setInput] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('groq_api_key') || '')
  const [showKeyInput, setShowKeyInput] = useState(false)
  const [error, setError] = useState(null)
  const bottomRef = useRef(null)

  const elements = result?.elements || []
  const filename = file?.name || 'document'

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' })
  }, [messages, isLoading])

  const saveApiKey = (key) => {
    setApiKey(key)
    localStorage.setItem('groq_api_key', key)
    setShowKeyInput(false)
  }

  const sendMessage = async (question) => {
    const q = (question || input).trim()
    if (!q || isLoading) return
    if (!apiKey) {
      setShowKeyInput(true)
      return
    }
    if (elements.length === 0) {
      setError('No document elements found. Please analyze a PDF first.')
      return
    }

    setInput('')
    setError(null)
    setMessages(prev => [...prev, { role: 'user', content: q }])
    setIsLoading(true)

    try {
      const response = await chatWithDocument(q, elements, filename, apiKey)
      setMessages(prev => [...prev, {
        role: 'assistant',
        content: response.answer,
        citations: response.citations || [],
        model: response.model,
        tokens: response.tokens_used,
      }])
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'AI chat error'
      setMessages(prev => [...prev, { role: 'error', content: msg }])
      setError(msg)
    } finally {
      setIsLoading(false)
    }
  }

  const handleKeyDown = (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault()
      sendMessage()
    }
  }

  return (
    <div className="flex flex-col h-full bg-surface-secondary/30">

      {/* Header */}
      <div className="flex items-center justify-between px-4 py-3 border-b border-white/10 bg-surface-secondary flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div className="p-1.5 rounded-lg bg-brand-500/20 text-brand-400">
            <Bot size={16} />
          </div>
          <div>
            <p className="text-xs font-semibold text-slate-100">Document AI Assistant</p>
            <p className="text-[10px] text-slate-400 font-mono">Powered by Groq + Llama 3.1</p>
          </div>
        </div>
        <button
          onClick={() => setShowKeyInput(s => !s)}
          className={`flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-md border transition-all
            ${apiKey
              ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/25'
              : 'bg-amber-500/15 border-amber-500/30 text-amber-300 hover:bg-amber-500/25'
            }`}
          title="Configure Groq API key"
        >
          <Key size={11} />
          {apiKey ? 'Key Set' : 'Add Key'}
        </button>
      </div>

      {/* API Key Setup Panel */}
      {showKeyInput && (
        <div className="flex-shrink-0 px-4 py-3 bg-amber-500/10 border-b border-amber-500/20 animate-in">
          <p className="text-xs text-amber-300 font-semibold mb-1 flex items-center gap-1">
            <Key size={12} /> Groq API Key Required (Free)
          </p>
          <p className="text-[11px] text-slate-400 mb-2">
            Get a free key at{' '}
            <a href="https://console.groq.com" target="_blank" rel="noreferrer"
              className="text-brand-400 underline underline-offset-2 hover:text-brand-300 inline-flex items-center gap-0.5">
              console.groq.com <ExternalLink size={10} />
            </a>
          </p>
          <div className="flex gap-2">
            <input
              type="password"
              placeholder="gsk_..."
              defaultValue={apiKey}
              onKeyDown={(e) => {
                if (e.key === 'Enter') saveApiKey(e.target.value)
              }}
              id="groq-api-key-input"
              className="flex-1 text-xs bg-surface-DEFAULT border border-white/10 px-3 py-1.5 rounded-lg text-slate-200 focus:outline-none focus:border-brand-500 font-mono"
            />
            <button
              onClick={() => saveApiKey(document.getElementById('groq-api-key-input').value)}
              className="btn-primary text-xs py-1.5 px-3"
            >
              Save
            </button>
            <button
              onClick={() => setShowKeyInput(false)}
              className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-white/10"
            >
              <X size={14} />
            </button>
          </div>
        </div>
      )}

      {/* Messages Area */}
      <div className="flex-1 overflow-y-auto flex flex-col gap-3 p-4">
        {messages.length === 0 && (
          <div className="flex flex-col gap-4 animate-in">
            {/* Welcome State */}
            <div className="text-center py-4">
              <div className="w-12 h-12 rounded-2xl bg-brand-500/20 border border-brand-500/30 flex items-center justify-center mx-auto mb-3">
                <Sparkles size={20} className="text-brand-400" />
              </div>
              <p className="text-sm font-semibold text-slate-200 mb-1">Ask about your document</p>
              <p className="text-[11px] text-slate-400 max-w-xs mx-auto leading-relaxed">
                The AI has read the full reconstructed structure and can answer questions, summarize sections, and cite exact page locations.
              </p>
            </div>

            {/* Suggested Questions */}
            <div className="flex flex-col gap-1.5">
              {SUGGESTED_QUESTIONS.map((q) => (
                <button
                  key={q}
                  onClick={() => sendMessage(q)}
                  disabled={!apiKey || elements.length === 0}
                  className="flex items-center gap-2 text-left px-3 py-2 rounded-lg bg-surface-tertiary/40 hover:bg-surface-tertiary/80 border border-white/5 hover:border-brand-500/30 text-xs text-slate-300 hover:text-white transition-all group disabled:opacity-40 disabled:cursor-not-allowed"
                >
                  <ChevronRight size={12} className="text-brand-400 flex-shrink-0 group-hover:translate-x-0.5 transition-transform" />
                  {q}
                </button>
              ))}
            </div>
          </div>
        )}

        {messages.map((msg, i) => (
          <MessageBubble key={i} msg={msg} onCitationClick={onCitationClick} />
        ))}

        {isLoading && (
          <div className="flex items-start gap-2.5 animate-in">
            <div className="w-7 h-7 rounded-full bg-brand-500/20 border border-brand-500/30 flex items-center justify-center flex-shrink-0 mt-0.5">
              <Bot size={14} className="text-brand-400" />
            </div>
            <div className="flex-1 bg-surface-tertiary/50 border border-white/10 rounded-xl rounded-tl-sm px-4 py-3">
              <div className="flex items-center gap-2 text-xs text-slate-400">
                <Loader2 size={13} className="animate-spin text-brand-400" />
                <span>Analyzing document context...</span>
              </div>
            </div>
          </div>
        )}

        <div ref={bottomRef} />
      </div>

      {/* Input Bar */}
      <div className="flex-shrink-0 p-3 border-t border-white/10 bg-surface-secondary">
        <div className="flex items-end gap-2">
          <div className="flex-1 relative">
            <textarea
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={handleKeyDown}
              placeholder={
                !apiKey
                  ? 'Add a Groq API key to enable AI chat...'
                  : elements.length === 0
                    ? 'Analyze a PDF document first...'
                    : 'Ask anything about this document...'
              }
              rows={2}
              disabled={isLoading || !apiKey || elements.length === 0}
              className="w-full text-xs bg-surface-DEFAULT border border-white/10 focus:border-brand-500 focus:ring-1 focus:ring-brand-500 rounded-xl px-3 py-2.5 text-slate-200 resize-none focus:outline-none placeholder:text-slate-500 disabled:opacity-50"
            />
          </div>
          <button
            onClick={() => sendMessage()}
            disabled={!input.trim() || isLoading || !apiKey || elements.length === 0}
            className="btn-primary p-2.5 self-end rounded-xl aspect-square"
            title="Send message (Enter)"
          >
            <Send size={15} />
          </button>
        </div>
        <p className="text-[10px] text-slate-500 mt-1.5 text-center font-mono">
          Enter to send · Shift+Enter for new line
        </p>
      </div>
    </div>
  )
}

function MessageBubble({ msg, onCitationClick }) {
  if (msg.role === 'user') {
    return (
      <div className="flex items-start gap-2.5 justify-end animate-in">
        <div className="max-w-[85%] bg-brand-600/25 border border-brand-500/30 rounded-xl rounded-tr-sm px-4 py-2.5">
          <p className="text-xs text-slate-100 leading-relaxed whitespace-pre-wrap">{msg.content}</p>
        </div>
        <div className="w-7 h-7 rounded-full bg-slate-600/40 border border-white/10 flex items-center justify-center flex-shrink-0 mt-0.5">
          <User size={14} className="text-slate-300" />
        </div>
      </div>
    )
  }

  if (msg.role === 'error') {
    return (
      <div className="flex items-start gap-2.5 animate-in">
        <div className="w-7 h-7 rounded-full bg-rose-500/20 border border-rose-500/30 flex items-center justify-center flex-shrink-0 mt-0.5">
          <AlertCircle size={14} className="text-rose-400" />
        </div>
        <div className="flex-1 bg-rose-500/10 border border-rose-500/25 rounded-xl rounded-tl-sm px-4 py-3">
          <p className="text-xs text-rose-300 leading-relaxed">{msg.content}</p>
        </div>
      </div>
    )
  }

  return (
    <div className="flex items-start gap-2.5 animate-in">
      <div className="w-7 h-7 rounded-full bg-brand-500/20 border border-brand-500/30 flex items-center justify-center flex-shrink-0 mt-0.5">
        <Bot size={14} className="text-brand-400" />
      </div>
      <div className="flex-1 flex flex-col gap-2">
        <div className="bg-surface-tertiary/50 border border-white/10 rounded-xl rounded-tl-sm px-4 py-3">
          <p className="text-xs text-slate-200 leading-relaxed whitespace-pre-wrap">{msg.content}</p>

          {/* Citations */}
          {msg.citations && msg.citations.length > 0 && (
            <div className="mt-3 pt-3 border-t border-white/10 flex flex-col gap-1.5">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-400">
                Source Citations
              </p>
              {msg.citations.map((c, i) => (
                <button
                  key={i}
                  onClick={() => onCitationClick?.(c)}
                  className="flex items-start gap-2 px-2.5 py-1.5 bg-brand-500/10 hover:bg-brand-500/20 border border-brand-500/25 rounded-lg text-left transition-all group"
                >
                  <span className="text-[10px] font-bold text-brand-400 mt-0.5">p.{c.page}</span>
                  <span className="text-[10px] text-slate-300 line-clamp-1 flex-1 group-hover:text-white">
                    {c.text_snippet}
                  </span>
                  <ExternalLink size={10} className="text-brand-500 flex-shrink-0 mt-0.5" />
                </button>
              ))}
            </div>
          )}
        </div>

        {msg.model && (
          <p className="text-[10px] text-slate-500 font-mono pl-1">
            {msg.model} · {msg.tokens} tokens
          </p>
        )}
      </div>
    </div>
  )
}
