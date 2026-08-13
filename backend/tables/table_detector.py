"""
Table detection using x-alignment clustering and ruled-line detection.
Reconstructs rows and columns from aligned text positions.
"""
from __future__ import annotations
import math
from typing import List, Dict, Tuple, Optional
from collections import defaultdict
import numpy as np
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from models import Block, Line, TableCell, TableData


class TableDetector:
    """
    Detects tables by:
    1. Finding groups of lines with strongly aligned x-positions (columns)
    2. Using PyMuPDF drawing paths to detect ruled-line tables
    3. Reconstructing cell content from row/column grid positions
    """

    def __init__(
        self,
        min_columns: int = 2,
        min_rows: int = 2,
        x_cluster_tolerance: float = 8.0,
        row_gap_max: float = 20.0,
    ):
        self.min_columns = min_columns
        self.min_rows = min_rows
        self.x_cluster_tolerance = x_cluster_tolerance
        self.row_gap_max = row_gap_max

    def detect_tables(
        self, blocks: List[Block], drawings: Optional[List[dict]] = None
    ) -> List[Tuple[List[Block], TableData]]:
        """
        Returns list of (constituent_blocks, TableData) for detected tables.
        """
        tables = []

        # Strategy 1: alignment-based detection
        alignment_tables = self._detect_by_alignment(blocks)
        tables.extend(alignment_tables)

        # Strategy 2: ruled-line detection (if drawing data provided)
        if drawings:
            ruled_tables = self._detect_by_drawings(blocks, drawings)
            tables.extend(ruled_tables)

        return tables

    # ------------------------------------------------------------------
    # Alignment-based table detection
    # ------------------------------------------------------------------

    def _detect_by_alignment(
        self, blocks: List[Block]
    ) -> List[Tuple[List[Block], TableData]]:
        """Detect tables by finding vertically aligned text columns."""
        # Group blocks by page
        by_page: Dict[int, List[Block]] = defaultdict(list)
        for b in blocks:
            by_page[b.page].append(b)

        tables = []
        for page_no, page_blocks in by_page.items():
            page_tables = self._find_page_tables(page_blocks)
            tables.extend(page_tables)

        return tables

    def _find_page_tables(
        self, blocks: List[Block]
    ) -> List[Tuple[List[Block], TableData]]:
        # Collect all lines from all blocks
        lines: List[Line] = []
        line_to_block: Dict[int, Block] = {}
        for b in blocks:
            for l in b.lines:
                idx = len(lines)
                lines.append(l)
                line_to_block[idx] = b

        if len(lines) < self.min_rows:
            return []

        # Find x-alignment clusters
        x_starts = [l.x0 for l in lines]
        col_positions = self._cluster_positions(x_starts)

        if len(col_positions) < self.min_columns:
            return []

        # Group lines into row groups based on y proximity
        row_groups = self._group_into_rows(lines, col_positions)

        if len(row_groups) < self.min_rows:
            return []

        # Build table data
        table_data = self._build_table_data(row_groups, col_positions)
        if table_data is None:
            return []

        # Collect constituent blocks using id(b) for safe deduplication
        seen_block_ids = set()
        used_blocks = []
        for i in range(len(lines)):
            if any(lines[i] in rg for rg in row_groups):
                b = line_to_block[i]
                if id(b) not in seen_block_ids:
                    seen_block_ids.add(id(b))
                    used_blocks.append(b)

        return [(used_blocks, table_data)]

    def _cluster_positions(self, positions: List[float]) -> List[float]:
        """Find distinct x-column positions by clustering."""
        if not positions:
            return []

        sorted_pos = sorted(set(positions))
        clusters: List[List[float]] = []
        current = [sorted_pos[0]]

        for p in sorted_pos[1:]:
            if p - current[-1] <= self.x_cluster_tolerance:
                current.append(p)
            else:
                clusters.append(current)
                current = [p]
        clusters.append(current)

        # Use median of each cluster
        return [float(np.median(c)) for c in clusters]

    def _group_into_rows(
        self, lines: List[Line], col_positions: List[float]
    ) -> List[List[Line]]:
        """Group lines into table rows by y-proximity."""
        sorted_lines = sorted(lines, key=lambda l: l.y0)

        # Check each line has multiple distinct x-column hits
        table_lines = []
        for l in sorted_lines:
            hits = sum(
                1 for cx in col_positions
                if abs(l.x0 - cx) <= self.x_cluster_tolerance * 3
            )
            if hits >= 1:
                table_lines.append(l)

        if len(table_lines) < self.min_rows:
            return []

        # Group into rows
        rows: List[List[Line]] = [[table_lines[0]]]
        for l in table_lines[1:]:
            last_row = rows[-1]
            row_y = last_row[0].y0
            if abs(l.y0 - row_y) <= self.row_gap_max:
                last_row.append(l)
            else:
                rows.append([l])

        return rows

    def _build_table_data(
        self, row_groups: List[List[Line]], col_positions: List[float]
    ) -> Optional[TableData]:
        if not row_groups or not col_positions:
            return None

        n_cols = len(col_positions)
        cells: List[List[TableCell]] = []

        for row_idx, row_lines in enumerate(row_groups):
            row_cells: List[TableCell] = []
            # Map each line to nearest column
            col_map: Dict[int, List[str]] = defaultdict(list)
            for l in row_lines:
                nearest_col = min(
                    range(n_cols),
                    key=lambda ci: abs(l.x0 - col_positions[ci])
                )
                col_map[nearest_col].append(l.text)

            row_y0 = min(l.y0 for l in row_lines)
            row_y1 = max(l.y1 for l in row_lines)

            for col_idx in range(n_cols):
                text = " ".join(col_map.get(col_idx, [""]))
                cx = col_positions[col_idx]
                cell = TableCell(
                    text=text.strip(),
                    row=row_idx,
                    col=col_idx,
                    bbox=[cx, row_y0, cx + 80, row_y1],
                )
                row_cells.append(cell)
            cells.append(row_cells)

        # Detect if first row looks like a header
        has_header = False
        if cells:
            first_row_lines = row_groups[0]
            if any(l.is_bold for l in first_row_lines):
                has_header = True

        return TableData(
            rows=cells,
            col_count=n_cols,
            row_count=len(cells),
            has_header=has_header,
        )

    # ------------------------------------------------------------------
    # Ruled-line table detection
    # ------------------------------------------------------------------

    def _detect_by_drawings(
        self, blocks: List[Block], drawings: List[dict]
    ) -> List[Tuple[List[Block], TableData]]:
        """
        Detect tables from PDF vector drawings (horizontal/vertical lines).
        Returns table data from the ruled grid structure.
        """
        # Extract horizontal lines
        h_lines: List[Tuple[float, float, float]] = []  # (y, x0, x1)
        v_lines: List[Tuple[float, float, float]] = []  # (x, y0, y1)

        for path in drawings:
            rect = path.get("rect")
            if rect is None:
                continue
            x0, y0, x1, y1 = rect
            width = x1 - x0
            height = y1 - y0
            if height < 2 and width > 20:  # horizontal line
                h_lines.append((y0, x0, x1))
            elif width < 2 and height > 10:  # vertical line
                v_lines.append((x0, y0, y1))

        if len(h_lines) < 2 or len(v_lines) < 2:
            return []

        # Cluster y-positions of horizontal lines → rows
        h_ys = sorted(set(l[0] for l in h_lines))
        row_ys = self._cluster_positions(h_ys)

        # Cluster x-positions of vertical lines → columns
        v_xs = sorted(set(l[0] for l in v_lines))
        col_xs = self._cluster_positions(v_xs)

        if len(row_ys) < 2 or len(col_xs) < 2:
            return []

        # Fill cells with text from blocks that fall within each cell
        n_rows = len(row_ys) - 1
        n_cols = len(col_xs) - 1
        cells: List[List[TableCell]] = []

        for ri in range(n_rows):
            row_y0, row_y1 = row_ys[ri], row_ys[ri + 1]
            row_cells: List[TableCell] = []
            for ci in range(n_cols):
                col_x0, col_x1 = col_xs[ci], col_xs[ci + 1]
                # Collect block text that falls inside this cell
                cell_texts = []
                for b in blocks:
                    if (b.x0 >= col_x0 - 5 and b.x1 <= col_x1 + 5 and
                            b.y0 >= row_y0 - 5 and b.y1 <= row_y1 + 5):
                        cell_texts.append(b.text)
                row_cells.append(TableCell(
                    text=" ".join(cell_texts).strip(),
                    row=ri,
                    col=ci,
                    bbox=[col_x0, row_y0, col_x1, row_y1],
                ))
            cells.append(row_cells)

        table_blocks = [
            b for b in blocks
            if b.x0 >= col_xs[0] - 5 and b.x1 <= col_xs[-1] + 5
            and b.y0 >= row_ys[0] - 5 and b.y1 <= row_ys[-1] + 5
        ]

        table_data = TableData(
            rows=cells,
            col_count=n_cols,
            row_count=n_rows,
            has_header=False,
        )
        return [(table_blocks, table_data)]
