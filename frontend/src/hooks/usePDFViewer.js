import { useState, useEffect, useRef, useCallback } from 'react'

export function usePDFViewer(file, currentPage = 1) {
  const canvasRef = useRef(null)
  const [pdfDoc, setPdfDoc] = useState(null)
  const [pageCount, setPageCount] = useState(0)
  const [pageSize, setPageSize] = useState({ width: 0, height: 0 })
  const [scale, setScale] = useState(1.2)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  // Dynamically load PDF.js and the PDF document safely inside useEffect
  useEffect(() => {
    if (!file) return
    let cancelled = false

    const loadPDF = async () => {
      setLoading(true)
      setError(null)
      try {
        const pdfjsLib = await import('pdfjs-dist')
        
        // Configure worker CDN URL safely
        if (pdfjsLib.GlobalWorkerOptions) {
          pdfjsLib.GlobalWorkerOptions.workerSrc = `https://cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version || '4.3.136'}/pdf.worker.min.mjs`
        }

        const arrayBuffer = await file.arrayBuffer()
        const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise
        if (!cancelled) {
          setPdfDoc(doc)
          setPageCount(doc.numPages)
        }
      } catch (err) {
        console.error('PDF.js load error:', err)
        if (!cancelled) setError(err.message || 'Failed to load PDF viewer')
      } finally {
        if (!cancelled) setLoading(false)
      }
    }

    loadPDF()
    return () => { cancelled = true }
  }, [file])

  // Render current page onto canvas
  useEffect(() => {
    if (!pdfDoc || !canvasRef.current) return
    let cancelled = false

    const renderPage = async () => {
      try {
        const page = await pdfDoc.getPage(currentPage)
        const viewport = page.getViewport({ scale })
        const canvas = canvasRef.current
        if (!canvas) return
        const ctx = canvas.getContext('2d')

        canvas.width = viewport.width
        canvas.height = viewport.height

        if (!cancelled) {
          setPageSize({ width: viewport.width, height: viewport.height })
          await page.render({ canvasContext: ctx, viewport }).promise
        }
      } catch (err) {
        console.error('PDF.js render error:', err)
      }
    }

    renderPage()
    return () => { cancelled = true }
  }, [pdfDoc, currentPage, scale])

  const zoomIn = useCallback(() => setScale(s => Math.min(s + 0.2, 3.0)), [])
  const zoomOut = useCallback(() => setScale(s => Math.max(s - 0.2, 0.5)), [])
  const resetZoom = useCallback(() => setScale(1.2), [])

  return { canvasRef, pageCount, pageSize, scale, loading, error, zoomIn, zoomOut, resetZoom }
}
