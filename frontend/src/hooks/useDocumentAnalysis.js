import { useState, useCallback } from 'react'
import { analyzePDF, exportDocument } from '../services/api'
import { saveDocumentToHistory } from '../services/historyStorage'

export function useDocumentAnalysis() {
  const [status, setStatus] = useState('idle') // idle | uploading | processing | done | error
  const [progress, setProgress] = useState(0)
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [selectedElement, setSelectedElement] = useState(null)
  const [highlightedPage, setHighlightedPage] = useState(1)
  const [file, setFile] = useState(null)
  const [currentDocId, setCurrentDocId] = useState(null)
  const [exports, setExports] = useState({ json: null, html: null, markdown: null })

  const analyze = useCallback(async (pdfFile) => {
    setFile(pdfFile)
    setStatus('uploading')
    setProgress(0)
    setError(null)
    setResult(null)
    setSelectedElement(null)
    setExports({ json: null, html: null, markdown: null })

    try {
      setStatus('processing')
      const data = await analyzePDF(pdfFile, setProgress)
      setResult(data)
      setStatus('done')

      // Save to IndexedDB persistence
      const saved = await saveDocumentToHistory(pdfFile, data)
      if (saved) {
        setCurrentDocId(saved.id)
      }
    } catch (err) {
      const msg = err.response?.data?.detail || err.message || 'Unknown error'
      setError(msg)
      setStatus('error')
    }
  }, [])

  const loadSavedDocument = useCallback((savedDoc) => {
    if (!savedDoc) return
    setFile(savedDoc.file)
    setResult(savedDoc.result)
    setCurrentDocId(savedDoc.id)
    setStatus('done')
    setError(null)
    setSelectedElement(null)
    setExports({ json: null, html: null, markdown: null })
  }, [])

  const addManualElement = useCallback((newElement) => {
    setResult((prev) => {
      if (!prev) return prev
      const updatedElements = [...(prev.elements || []), newElement]
      return { ...prev, elements: updatedElements }
    })
    setSelectedElement(newElement)
    setExports({ json: null, html: null, markdown: null })
  }, [])

  const selectElement = useCallback((elem) => {
    setSelectedElement(elem)
    if (elem?.page) setHighlightedPage(elem.page)
  }, [])

  const updateElement = useCallback((elementId, updatedFields) => {
    setResult((prev) => {
      if (!prev || !prev.elements) return prev
      const updatedElements = prev.elements.map((el) => {
        if (el.id === elementId) {
          return { ...el, ...updatedFields }
        }
        return el
      })
      const newResult = { ...prev, elements: updatedElements }

      // Update selected element reference if currently selected
      if (selectedElement?.id === elementId) {
        setSelectedElement((s) => ({ ...s, ...updatedFields }))
      }

      return newResult
    })
    // Invalidate cached export formats so they re-render or re-fetch
    setExports({ json: null, html: null, markdown: null })
  }, [selectedElement])

  const deleteElement = useCallback((elementId) => {
    setResult((prev) => {
      if (!prev || !prev.elements) return prev
      const updatedElements = prev.elements.filter((el) => el.id !== elementId)
      return { ...prev, elements: updatedElements }
    })
    if (selectedElement?.id === elementId) {
      setSelectedElement(null)
    }
    setExports({ json: null, html: null, markdown: null })
  }, [selectedElement])

  const fetchExport = useCallback(async (format) => {
    if (!file && !result) return
    try {
      if (file) {
        const data = await exportDocument(file, format)
        setExports(prev => ({ ...prev, [format]: data }))
        return data
      }
    } catch (err) {
      console.error('Export error:', err)
    }
  }, [file, result])

  const reset = useCallback(() => {
    setStatus('idle')
    setProgress(0)
    setResult(null)
    setError(null)
    setSelectedElement(null)
    setFile(null)
    setCurrentDocId(null)
    setExports({ json: null, html: null, markdown: null })
  }, [])

  return {
    status, progress, result, error,
    selectedElement, highlightedPage,
    file, currentDocId, exports,
    analyze, loadSavedDocument, addManualElement, selectElement, fetchExport, reset,
    updateElement, deleteElement,
    setHighlightedPage,
  }
}
