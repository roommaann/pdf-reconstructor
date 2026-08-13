import { useState, useRef } from 'react'

const TYPE_COLORS = {
  title:     { stroke: '#fbbf24', fill: 'rgba(251, 191, 36, 0.12)', labelBg: '#b45309' },
  heading:   { stroke: '#f472b6', fill: 'rgba(244, 114, 182, 0.16)', labelBg: '#db2777' }, // Pink
  paragraph: { stroke: '#94a3b8', fill: 'rgba(148, 163, 184, 0.06)', labelBg: '#475569' },
  list:      { stroke: '#34d399', fill: 'rgba(52, 211, 153, 0.12)', labelBg: '#047857' },
  table:     { stroke: '#38bdf8', fill: 'rgba(56, 189, 248, 0.12)', labelBg: '#0284c7' },
  unknown:   { stroke: '#6b7280', fill: 'rgba(107, 114, 128, 0.08)', labelBg: '#374151' },
}

/**
 * Interactive SVG overlay that highlights detected document elements in the PDF canvas.
 * Supports manual drawing of new bounding boxes when annotationMode is active.
 */
export default function BBoxOverlay({
  elements,
  pageSize,
  selectedElement,
  onElementClick,
  isDrawingMode,
  onFinishDrawing,
}) {
  const [hoveredId, setHoveredId] = useState(null)
  const [currentDraw, setCurrentDraw] = useState(null)
  const svgRef = useRef(null)

  if (!pageSize?.width || !pageSize?.height) return null

  const getSVGCoordinates = (e) => {
    if (!svgRef.current) return { x: 0, y: 0 }
    const rect = svgRef.current.getBoundingClientRect()
    const scaleX = pageSize.width / rect.width
    const scaleY = pageSize.height / rect.height
    return {
      x: (e.clientX - rect.left) * scaleX,
      y: (e.clientY - rect.top) * scaleY,
    }
  }

  const handleMouseDown = (e) => {
    if (!isDrawingMode) return
    e.preventDefault()
    e.stopPropagation()
    const { x, y } = getSVGCoordinates(e)
    setCurrentDraw({ startX: x, startY: y, currentX: x, currentY: y })
  }

  const handleMouseMove = (e) => {
    if (!isDrawingMode || !currentDraw) return
    e.preventDefault()
    const { x, y } = getSVGCoordinates(e)
    setCurrentDraw((prev) => prev ? { ...prev, currentX: x, currentY: y } : null)
  }

  const handleMouseUp = () => {
    if (!isDrawingMode || !currentDraw) return
    const x0 = Math.min(currentDraw.startX, currentDraw.currentX)
    const y0 = Math.min(currentDraw.startY, currentDraw.currentY)
    const x1 = Math.max(currentDraw.startX, currentDraw.currentX)
    const y1 = Math.max(currentDraw.startY, currentDraw.currentY)

    // Only create if box has a minimum visible size (at least 15x10 px)
    if (x1 - x0 > 15 && y1 - y0 > 10) {
      onFinishDrawing?.([x0, y0, x1, y1])
    }
    setCurrentDraw(null)
  }

  return (
    <svg
      ref={svgRef}
      className="bbox-overlay"
      width={pageSize.width}
      height={pageSize.height}
      style={{ cursor: isDrawingMode ? 'crosshair' : 'pointer' }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    >
      {/* Existing parsed elements */}
      {elements.map((elem) => {
        const [x0, y0, x1, y1] = elem.bbox
        const colors = TYPE_COLORS[elem.type] || TYPE_COLORS.unknown
        const isSelected = selectedElement?.id === elem.id
        const isHovered = hoveredId === elem.id

        const rx = x0
        const ry = y0
        const rw = Math.max(x1 - x0, 10)
        const rh = Math.max(y1 - y0, 10)

        const strokeWidth = isSelected ? 2.5 : isHovered ? 2 : 1
        const confidencePct = Math.round((elem.confidence ?? 0.8) * 100)

        return (
          <g
            key={elem.id}
            onClick={(e) => {
              if (isDrawingMode) return
              e.stopPropagation()
              onElementClick?.(elem)
            }}
            onMouseEnter={() => !isDrawingMode && setHoveredId(elem.id)}
            onMouseLeave={() => !isDrawingMode && setHoveredId(null)}
          >
            {/* Bounding box rectangle */}
            <rect
              x={rx}
              y={ry}
              width={rw}
              height={rh}
              fill={isSelected ? colors.fill.replace(/0\.\d+/, '0.28') : isHovered ? colors.fill.replace(/0\.\d+/, '0.22') : colors.fill}
              stroke={isSelected ? '#ec4899' : isHovered ? colors.stroke : colors.stroke}
              strokeWidth={strokeWidth}
              strokeDasharray={isSelected || isHovered ? 'none' : '4 3'}
              rx={3}
              style={{
                transition: 'all 0.15s ease-out',
                filter: isSelected ? 'drop-shadow(0 0 10px rgba(236, 72, 153, 0.75))' : 'none'
              }}
            />

            {/* Type badge on hover or selection */}
            {(isSelected || isHovered) && !isDrawingMode && (
              <g transform={`translate(${rx}, ${Math.max(ry - 20, 2)})`}>
                <rect
                  x={0}
                  y={0}
                  width={Math.min(rw, 140)}
                  height={18}
                  fill={colors.labelBg}
                  rx={3}
                  opacity={0.95}
                />
                <text
                  x={5}
                  y={13}
                  fill="#ffffff"
                  fontSize="10"
                  fontFamily="monospace"
                  fontWeight="600"
                >
                  {elem.type}{elem.level ? ` H${elem.level}` : ''} ({confidencePct}%)
                </text>
              </g>
            )}
          </g>
        )
      })}

      {/* Real-time active drawing box */}
      {currentDraw && (
        <rect
          x={Math.min(currentDraw.startX, currentDraw.currentX)}
          y={Math.min(currentDraw.startY, currentDraw.currentY)}
          width={Math.abs(currentDraw.currentX - currentDraw.startX)}
          height={Math.abs(currentDraw.currentY - currentDraw.startY)}
          fill="rgba(236, 72, 153, 0.25)"
          stroke="#f472b6"
          strokeWidth={2}
          strokeDasharray="4 2"
          rx={2}
        />
      )}
    </svg>
  )
}
