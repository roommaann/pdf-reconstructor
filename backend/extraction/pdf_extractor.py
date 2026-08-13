"""
PDF text extraction using PyMuPDF.
Extracts text spans with full positional + font metadata.
"""
from __future__ import annotations
import uuid
from pathlib import Path
from typing import List, Tuple
import fitz  # PyMuPDF

import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from models import TextSpan, PageInfo


class ExtractionError(Exception):
    pass


class PDFExtractor:
    def __init__(self, min_text_area: float = 0.01):
        """
        Args:
            min_text_area: Minimum fraction of page area that must contain text
                           before we flag the page as image-only.
        """
        self.min_text_area = min_text_area

    # ------------------------------------------------------------------
    # Public API
    # ------------------------------------------------------------------

    def extract(self, pdf_path: str | Path) -> Tuple[List[TextSpan], List[PageInfo], List[str]]:
        """
        Open the PDF and extract all text spans with metadata.

        Returns:
            spans       – flat list of TextSpan objects across all pages
            page_infos  – PageInfo per page (dimensions etc.)
            warnings    – list of warning strings
        """
        warnings: List[str] = []
        spans: List[TextSpan] = []
        page_infos: List[PageInfo] = []

        try:
            doc = fitz.open(str(pdf_path))
        except Exception as e:
            raise ExtractionError(f"Cannot open PDF: {e}") from e

        if doc.page_count == 0:
            raise ExtractionError("PDF has no pages.")

        for page_idx in range(doc.page_count):
            page = doc[page_idx]
            page_no = page_idx + 1
            width = page.rect.width
            height = page.rect.height
            page_infos.append(PageInfo(page=page_no, width=width, height=height))

            page_spans = self._extract_page_spans(page, page_no, warnings)
            spans.extend(page_spans)

        doc.close()

        if not spans:
            warnings.append("No extractable text found. The PDF may be image-only or encrypted.")

        return spans, page_infos, warnings

    # ------------------------------------------------------------------
    # Internals
    # ------------------------------------------------------------------

    def _extract_page_spans(
        self, page: fitz.Page, page_no: int, warnings: List[str]
    ) -> List[TextSpan]:
        """Extract all text spans from a single page."""
        spans: List[TextSpan] = []

        try:
            blocks = page.get_text("rawdict", flags=fitz.TEXT_PRESERVE_WHITESPACE)["blocks"]
        except Exception as e:
            warnings.append(f"Page {page_no}: text extraction failed ({e})")
            return spans

        total_text = page.get_text("text").strip()
        if not total_text:
            # Check if page has images (likely scanned)
            img_list = page.get_images(full=True)
            if img_list:
                warnings.append(
                    f"Page {page_no}: appears to be image-only (scanned). "
                    "Text extraction skipped."
                )
            else:
                warnings.append(f"Page {page_no}: no text content found.")
            return spans

        for block in blocks:
            if block.get("type") != 0:  # 0 = text block
                continue
            for line in block.get("lines", []):
                for span in line.get("spans", []):
                    text = span.get("text")
                    if text is None and "chars" in span:
                        text = "".join(c.get("c", "") for c in span.get("chars", []))
                    text = (text or "").strip()
                    if not text:
                        continue

                    bbox = span.get("bbox", [0, 0, 0, 0])
                    x0, y0, x1, y1 = bbox

                    # Skip degenerate bboxes
                    if x1 <= x0 or y1 <= y0:
                        continue

                    font_name = span.get("font", "")
                    font_size = span.get("size", 12.0)
                    font_flags = span.get("flags", 0)
                    color = span.get("color", 0)

                    ts = TextSpan(
                        text=text,
                        x0=round(x0, 2),
                        y0=round(y0, 2),
                        x1=round(x1, 2),
                        y1=round(y1, 2),
                        font_size=round(font_size, 2),
                        font_name=font_name,
                        font_flags=font_flags,
                        page=page_no,
                        span_id=str(uuid.uuid4())[:8],
                    )
                    spans.append(ts)

        return spans

    # ------------------------------------------------------------------
    # Helper: get page drawings (for ruled-table detection)
    # ------------------------------------------------------------------

    @staticmethod
    def get_page_drawings(pdf_path: str | Path, page_no: int) -> list:
        """
        Return vector drawing paths on the given page (1-indexed).
        Used by the table detector to find ruled lines.
        """
        try:
            doc = fitz.open(str(pdf_path))
            page = doc[page_no - 1]
            paths = page.get_drawings()
            doc.close()
            return paths
        except Exception:
            return []
