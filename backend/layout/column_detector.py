"""
Column detection: determines how many columns are on each page
and their x-boundaries using histogram analysis.
"""
from __future__ import annotations
from typing import List, Tuple, Dict
import numpy as np
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from models import Block, PageInfo


class ColumnDetector:
    """
    Uses a histogram of block x-start positions to detect column breaks.
    Returns per-page column boundaries as [[x_start, x_end], ...].
    """

    def __init__(self, min_gap: float = 20.0, max_columns: int = 4):
        self.min_gap = min_gap
        self.max_columns = max_columns

    def detect(
        self, blocks: List[Block], page_infos: List[PageInfo]
    ) -> Dict[int, List[List[float]]]:
        """
        Returns {page_no: [[col_x0, col_x1], ...]}
        """
        page_widths = {pi.page: pi.width for pi in page_infos}
        by_page: Dict[int, List[Block]] = {}
        for b in blocks:
            by_page.setdefault(b.page, []).append(b)

        result: Dict[int, List[List[float]]] = {}
        for page_no, page_blocks in by_page.items():
            width = page_widths.get(page_no, 612.0)
            cols = self._detect_page_columns(page_blocks, width)
            result[page_no] = cols

        return result

    def _detect_page_columns(
        self, blocks: List[Block], page_width: float
    ) -> List[List[float]]:
        if not blocks:
            return [[0, page_width]]

        x0_vals = np.array([b.x0 for b in blocks])
        x1_vals = np.array([b.x1 for b in blocks])

        # Build a coverage histogram: which x positions have text
        bins = int(page_width)
        coverage = np.zeros(bins)
        for b in blocks:
            lo = max(0, int(b.x0))
            hi = min(bins - 1, int(b.x1))
            if lo < hi:
                coverage[lo:hi] += 1

        # Smooth
        kernel = np.ones(5) / 5
        smoothed = np.convolve(coverage, kernel, mode="same")

        # Find gaps (zero or near-zero coverage in the middle region)
        # Only look between 15% and 85% of page width to skip margins
        margin_l = int(page_width * 0.05)
        margin_r = int(page_width * 0.95)
        inner = smoothed[margin_l:margin_r]

        # Threshold: gap if coverage < 10% of peak
        peak = inner.max() if inner.size > 0 else 1
        threshold = peak * 0.10
        gap_mask = inner < threshold

        # Find contiguous gap regions
        gaps = self._find_contiguous_gaps(gap_mask, margin_l, min_width=int(self.min_gap))

        if not gaps or len(gaps) >= self.max_columns:
            return [[float(x0_vals.min()), float(x1_vals.max())]]

        # Build column boundaries from gaps
        col_boundaries = []
        prev_end = 0.0
        for gap_start, gap_end in gaps:
            col_mid = (gap_start + gap_end) / 2
            col_boundaries.append([prev_end, float(col_mid)])
            prev_end = float(col_mid)
        col_boundaries.append([prev_end, page_width])

        return col_boundaries

    def _find_contiguous_gaps(
        self, gap_mask: np.ndarray, offset: int, min_width: int
    ) -> List[Tuple[float, float]]:
        gaps = []
        in_gap = False
        start = 0
        for i, is_gap in enumerate(gap_mask):
            if is_gap and not in_gap:
                in_gap = True
                start = i
            elif not is_gap and in_gap:
                in_gap = False
                width = i - start
                if width >= min_width:
                    gaps.append((start + offset, i + offset))
        if in_gap:
            width = len(gap_mask) - start
            if width >= min_width:
                gaps.append((start + offset, len(gap_mask) + offset))
        return gaps


def assign_columns(blocks: List[Block], col_boundaries: Dict[int, List[List[float]]]) -> None:
    """
    In-place: assign block.column based on which column its x-center falls into.
    """
    for block in blocks:
        page_cols = col_boundaries.get(block.page, [[0, 9999]])
        cx = (block.x0 + block.x1) / 2
        for col_idx, (cx0, cx1) in enumerate(page_cols):
            if cx0 <= cx < cx1:
                block.column = col_idx
                break
        else:
            block.column = len(page_cols) - 1
