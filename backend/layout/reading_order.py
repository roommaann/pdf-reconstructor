"""
Reading order: sorts blocks by column-then-y so multi-column PDFs
are read in the correct left-to-right, top-to-bottom order.
"""
from __future__ import annotations
from typing import List, Dict
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from models import Block


def sort_reading_order(
    blocks: List[Block],
    col_boundaries: Dict[int, List[List[float]]],
) -> List[Block]:
    """
    Returns a new list of blocks in correct reading order.

    For single-column pages: simple top-to-bottom order.
    For multi-column pages: column 0 top-to-bottom, then column 1, etc.
    """
    by_page: Dict[int, List[Block]] = {}
    for b in blocks:
        by_page.setdefault(b.page, []).append(b)

    ordered: List[Block] = []
    for page_no in sorted(by_page.keys()):
        page_blocks = by_page[page_no]
        page_cols = col_boundaries.get(page_no, [[0, 9999]])
        n_cols = len(page_cols)

        if n_cols <= 1:
            # Single column: sort by y0
            page_blocks.sort(key=lambda b: b.y0)
            ordered.extend(page_blocks)
        else:
            # Multi-column: sort by (column, y0)
            page_blocks.sort(key=lambda b: (b.column, b.y0))
            ordered.extend(page_blocks)

    return ordered
