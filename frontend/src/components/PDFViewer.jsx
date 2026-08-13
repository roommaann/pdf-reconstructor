import { ZoomIn, ZoomOut, RotateCcw, ChevronLeft, ChevronRight, Loader2, Maximize2, PenTool, MousePointer } from 'lucide-react'
import { usePDFViewer } from '../hooks/usePDFViewer'
import BBoxOverlay from './BBoxOverlay'

export default function PDFViewer({
  file,
  currentPage,
  onPageChange,
  elements = [],
  selectedElement,
  onElementClick,
  isDrawingMode,
  onToggleDrawingMode,
  onFinishDrawing,
}) {
  const { canvasRef, pageCount, pageSize, scale, loading, zoomIn, zoomOut, resetZoom } =
    usePDFViewer(file, currentPage)

  const pageElements = elements.filter(e => e.page === currentPage)

  return (
    <div className="flex flex-col h-full bg-surface-DEFAULT">
      {/* Viewer Toolbar Header */}
      <div className="flex items-center justify-between px-4 py-2 bg-surface-secondary border-b border-white/10 flex-shrink-0 flex-wrap gap-2">
        {/* Page Selector */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => onPageChange(Math.max(1, currentPage - 1))}
            disabled={currentPage <= 1}
            className="btn-secondary px-2 py-1 disabled:opacity-30"
            title="Previous page (Left arrow)"
          >
            <ChevronLeft size={16} />
          </button>
          <div className="flex items-center gap-1 text-xs font-mono text-slate-200 bg-surface-tertiary px-3 py-1 rounded-lg border border-white/5">
            <span className="font-bold text-brand-300">{currentPage}</span>
            <span className="text-slate-500">/</span>
            <span className="text-slate-400">{pageCount || '1'}</span>
          </div>
          <button
            onClick={() => onPageChange(Math.min(pageCount, currentPage + 1))}
            disabled={currentPage >= pageCount}
            className="btn-secondary px-2 py-1 disabled:opacity-30"
            title="Next page (Right arrow)"
          >
            <ChevronRight size={16} />
          </button>
        </div>

        {/* Annotation & Drawing Mode Toggle */}
        <div className="flex items-center gap-2">
          <button
            onClick={onToggleDrawingMode}
            className={`
              flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-semibold transition-all border
              ${isDrawingMode
                ? 'bg-indigo-600 border-indigo-400 text-white shadow-lg ring-2 ring-indigo-500/30'
                : 'bg-surface-tertiary/60 border-white/10 text-slate-300 hover:text-white hover:bg-surface-tertiary'
              }
            `}
            title="Click and drag on the page to draw a custom box"
          >
            {isDrawingMode ? <PenTool size={13} className="animate-pulse" /> : <MousePointer size={13} />}
            {isDrawingMode ? 'Drawing Box...' : 'Annotate / Draw Box'}
          </button>
        </div>

        {/* Zoom Controls */}
        <div className="flex items-center gap-1.5">
          <button onClick={zoomOut} className="btn-secondary px-2 py-1" title="Zoom out">
            <ZoomOut size={15} />
          </button>
          <button
            onClick={resetZoom}
            className="btn-secondary px-3 py-1 text-xs font-mono font-bold text-slate-300 hover:text-white"
            title="Reset scale to 100%"
          >
            {Math.round(scale * 100)}%
          </button>
          <button onClick={zoomIn} className="btn-secondary px-2 py-1" title="Zoom in">
            <ZoomIn size={15} />
          </button>
        </div>
      </div>

      {/* Canvas + SVG BBox Layer Viewport */}
      <div className="flex-1 overflow-auto flex items-center justify-center p-6 bg-surface-DEFAULT/50 select-none">
        {loading && (
          <div className="flex flex-col items-center gap-3 text-slate-400">
            <Loader2 size={32} className="animate-spin text-brand-400" />
            <span className="text-xs font-mono">Rendering PDF Canvas...</span>
          </div>
        )}

        <div
          className="relative inline-block shadow-2xl rounded border border-white/10 transition-transform"
          style={{ display: loading ? 'none' : 'inline-block' }}
        >
          {/* PDF Page Canvas */}
          <canvas ref={canvasRef} className="block rounded" />

          {/* SVG Bounding Boxes Overlay */}
          <BBoxOverlay
            elements={pageElements}
            pageSize={pageSize}
            selectedElement={selectedElement}
            onElementClick={onElementClick}
            isDrawingMode={isDrawingMode}
            onFinishDrawing={onFinishDrawing}
          />
        </div>
      </div>
    </div>
  )
}
