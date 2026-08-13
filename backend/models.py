"""
Core data models for the PDF reconstruction pipeline.
"""
from __future__ import annotations
from dataclasses import dataclass, field
from typing import List, Optional, Literal, Any, Dict
from enum import Enum


# ---------------------------------------------------------------------------
# Low-level span / line / block
# ---------------------------------------------------------------------------

@dataclass(unsafe_hash=True)
class TextSpan:
    """A single text run extracted from a PDF page with full metadata."""
    text: str
    x0: float
    y0: float
    x1: float
    y1: float
    font_size: float
    font_name: str
    font_flags: int        # PyMuPDF flags bitfield
    page: int
    span_id: str = ""

    @property
    def width(self) -> float:
        return self.x1 - self.x0

    @property
    def height(self) -> float:
        return self.y1 - self.y0

    @property
    def bbox(self) -> List[float]:
        return [self.x0, self.y0, self.x1, self.y1]

    @property
    def is_bold(self) -> bool:
        return bool(self.font_flags & 2**4)   # fitz FLAG_BOLD = 16

    @property
    def is_italic(self) -> bool:
        return bool(self.font_flags & 2**1)   # fitz FLAG_ITALIC = 2

    @property
    def cx(self) -> float:
        return (self.x0 + self.x1) / 2

    @property
    def cy(self) -> float:
        return (self.y0 + self.y1) / 2


@dataclass(unsafe_hash=True)
class Line:
    """A horizontal run of spans sharing roughly the same baseline."""
    spans: List[TextSpan] = field(default_factory=list)
    page: int = 0

    @property
    def text(self) -> str:
        return " ".join(s.text.strip() for s in self.spans if s.text.strip())

    @property
    def x0(self) -> float:
        return min(s.x0 for s in self.spans)

    @property
    def y0(self) -> float:
        return min(s.y0 for s in self.spans)

    @property
    def x1(self) -> float:
        return max(s.x1 for s in self.spans)

    @property
    def y1(self) -> float:
        return max(s.y1 for s in self.spans)

    @property
    def bbox(self) -> List[float]:
        return [self.x0, self.y0, self.x1, self.y1]

    @property
    def font_size(self) -> float:
        if not self.spans:
            return 0
        sizes = [s.font_size for s in self.spans]
        return max(sizes)

    @property
    def is_bold(self) -> bool:
        return any(s.is_bold for s in self.spans)

    @property
    def height(self) -> float:
        return self.y1 - self.y0

    @property
    def width(self) -> float:
        return self.x1 - self.x0


@dataclass(unsafe_hash=True)
class Block:
    """A vertical cluster of lines forming a logical text block."""
    lines: List[Line] = field(default_factory=list)
    page: int = 0
    column: int = 0   # column index (0-based)

    @property
    def text(self) -> str:
        return "\n".join(l.text for l in self.lines if l.text)

    @property
    def x0(self) -> float:
        return min(l.x0 for l in self.lines)

    @property
    def y0(self) -> float:
        return min(l.y0 for l in self.lines)

    @property
    def x1(self) -> float:
        return max(l.x1 for l in self.lines)

    @property
    def y1(self) -> float:
        return max(l.y1 for l in self.lines)

    @property
    def bbox(self) -> List[float]:
        return [self.x0, self.y0, self.x1, self.y1]

    @property
    def font_size(self) -> float:
        if not self.lines:
            return 0
        return max(l.font_size for l in self.lines)

    @property
    def is_bold(self) -> bool:
        return any(l.is_bold for l in self.lines)

    @property
    def line_count(self) -> int:
        return len(self.lines)


# ---------------------------------------------------------------------------
# Document element types
# ---------------------------------------------------------------------------

ElementType = Literal[
    "title", "heading", "paragraph", "list_item", "list",
    "table", "table_cell", "caption", "footer", "header", "unknown"
]


@dataclass
class TableCell:
    text: str
    row: int
    col: int
    bbox: List[float]


@dataclass
class TableData:
    rows: List[List[TableCell]]
    col_count: int
    row_count: int
    has_header: bool = False


@dataclass
class DocumentElement:
    """A fully classified, positioned document element."""
    id: str
    type: ElementType
    text: str
    page: int
    bbox: List[float]
    confidence: float
    level: Optional[int] = None          # heading level 1-3
    children: List["DocumentElement"] = field(default_factory=list)
    table_data: Optional[TableData] = None
    list_items: Optional[List[str]] = None
    is_numbered_list: bool = False
    font_size: Optional[float] = None
    is_bold: Optional[bool] = None
    column: int = 0
    metadata: Dict[str, Any] = field(default_factory=dict)

    def to_dict(self) -> dict:
        d = {
            "id": self.id,
            "type": self.type,
            "text": self.text,
            "page": self.page,
            "bbox": self.bbox,
            "confidence": round(self.confidence, 4),
        }
        if self.level is not None:
            d["level"] = self.level
        if self.list_items is not None:
            d["list_items"] = self.list_items
            d["is_numbered_list"] = self.is_numbered_list
        if self.table_data is not None:
            d["table"] = {
                "rows": [
                    [{"text": c.text, "row": c.row, "col": c.col, "bbox": c.bbox}
                     for c in row]
                    for row in self.table_data.rows
                ],
                "col_count": self.table_data.col_count,
                "row_count": self.table_data.row_count,
                "has_header": self.table_data.has_header,
            }
        if self.children:
            d["children"] = [c.to_dict() for c in self.children]
        return d


@dataclass
class PageInfo:
    page: int
    width: float
    height: float
    column_boundaries: List[List[float]] = field(default_factory=list)


@dataclass
class DocumentResult:
    elements: List[DocumentElement]
    page_count: int
    pages: List[PageInfo]
    processing_warnings: List[str] = field(default_factory=list)

    def to_dict(self) -> dict:
        return {
            "page_count": self.page_count,
            "elements": [e.to_dict() for e in self.elements],
            "pages": [
                {
                    "page": p.page,
                    "width": p.width,
                    "height": p.height,
                    "column_boundaries": p.column_boundaries,
                }
                for p in self.pages
            ],
            "warnings": self.processing_warnings,
        }
