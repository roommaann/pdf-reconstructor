"""
Groups raw TextSpans into Lines and then Lines into Blocks.
"""
from __future__ import annotations
from typing import List
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from models import TextSpan, Line, Block


# ------------------------------------------------------------------
# Line builder
# ------------------------------------------------------------------

class LineBuilder:
    """
    Groups TextSpans that share approximately the same vertical baseline
    into Line objects.  Two spans are on the same line if their vertical
    overlap is > `overlap_threshold` fraction of the shorter span's height.
    """

    def __init__(self, overlap_threshold: float = 0.5, y_tolerance: float = 3.0):
        self.overlap_threshold = overlap_threshold
        self.y_tolerance = y_tolerance

    def build_lines(self, spans: List[TextSpan]) -> List[Line]:
        if not spans:
            return []

        # Group by page first
        by_page: dict[int, List[TextSpan]] = {}
        for s in spans:
            by_page.setdefault(s.page, []).append(s)

        all_lines: List[Line] = []
        for page_no in sorted(by_page.keys()):
            page_spans = sorted(by_page[page_no], key=lambda s: (s.y0, s.x0))
            lines = self._group_into_lines(page_spans, page_no)
            all_lines.extend(lines)

        return all_lines

    def _group_into_lines(self, spans: List[TextSpan], page_no: int) -> List[Line]:
        lines: List[Line] = []
        current_line = Line(spans=[spans[0]], page=page_no)

        for span in spans[1:]:
            if self._same_line(current_line.spans[-1], span):
                current_line.spans.append(span)
            else:
                # Sort spans left-to-right before storing
                current_line.spans.sort(key=lambda s: s.x0)
                lines.append(current_line)
                current_line = Line(spans=[span], page=page_no)

        current_line.spans.sort(key=lambda s: s.x0)
        lines.append(current_line)
        return lines

    def _same_line(self, a: TextSpan, b: TextSpan) -> bool:
        """True if two spans share the same baseline row."""
        # Use y-midpoint distance
        mid_a = (a.y0 + a.y1) / 2
        mid_b = (b.y0 + b.y1) / 2
        avg_h = ((a.y1 - a.y0) + (b.y1 - b.y0)) / 2
        if avg_h == 0:
            return abs(mid_a - mid_b) <= self.y_tolerance
        return abs(mid_a - mid_b) <= avg_h * self.overlap_threshold


# ------------------------------------------------------------------
# Block builder
# ------------------------------------------------------------------

class BlockBuilder:
    """
    Groups Lines into Blocks (paragraphs/sections) by detecting
    significant vertical gaps between consecutive lines.
    """

    def __init__(self, gap_multiplier: float = 1.5):
        """
        gap_multiplier: a gap larger than gap_multiplier * median_line_height
                        triggers a new block.
        """
        self.gap_multiplier = gap_multiplier

    def build_blocks(self, lines: List[Line]) -> List[Block]:
        if not lines:
            return []

        # Group by page
        by_page: dict[int, List[Line]] = {}
        for l in lines:
            by_page.setdefault(l.page, []).append(l)

        all_blocks: List[Block] = []
        for page_no in sorted(by_page.keys()):
            page_lines = sorted(by_page[page_no], key=lambda l: (l.y0, l.x0))
            blocks = self._group_into_blocks(page_lines, page_no)
            all_blocks.extend(blocks)

        return all_blocks

    def _group_into_blocks(self, lines: List[Line], page_no: int) -> List[Block]:
        if not lines:
            return []

        # Compute median line height to calibrate gap threshold
        heights = [l.height for l in lines if l.height > 0]
        if heights:
            import statistics
            median_h = statistics.median(heights)
        else:
            median_h = 12.0

        gap_threshold = self.gap_multiplier * median_h

        blocks: List[Block] = []
        current_block = Block(lines=[lines[0]], page=page_no)

        for i in range(1, len(lines)):
            prev = lines[i - 1]
            curr = lines[i]
            gap = curr.y0 - prev.y1

            # Also break if x-start differs greatly (different column)
            x_shift = abs(curr.x0 - prev.x0)
            large_x_shift = x_shift > 100  # likely column break

            if gap > gap_threshold or large_x_shift:
                blocks.append(current_block)
                current_block = Block(lines=[curr], page=page_no)
            else:
                current_block.lines.append(curr)

        blocks.append(current_block)
        return blocks
