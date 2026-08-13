"""
Document builder: orchestrates all pipeline stages and produces
the final list of DocumentElement objects in reading order.
"""
from __future__ import annotations
import uuid
from typing import List, Dict, Set
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from models import (
    Block, DocumentElement, DocumentResult, PageInfo, TableData
)


class DocumentBuilder:
    """
    Combines heading, list, table, and paragraph classifications
    into an ordered list of DocumentElement objects.
    """

    def build(
        self,
        ordered_blocks: List[Block],
        heading_results: list,   # [(block, level_or_None, confidence)]
        list_results: list,      # [(block, is_list, is_numbered, conf, clean)]
        table_results: list,     # [(constituent_blocks, TableData)]
        page_infos: List[PageInfo],
    ) -> DocumentResult:

        # Index results by block id
        heading_map: Dict[int, tuple] = {
            id(r[0]): r for r in heading_results
        }
        list_map: Dict[int, tuple] = {
            id(r[0]): r for r in list_results
        }

        # Collect table block sets
        table_block_sets: List[Tuple[Set[int], TableData]] = []
        table_elements: Dict[int, DocumentElement] = {}  # block id → table element

        for table_blocks, table_data in table_results:
            block_ids = {id(b) for b in table_blocks}
            table_elem = DocumentElement(
                id=self._new_id(),
                type="table",
                text=self._table_text(table_data),
                page=table_blocks[0].page if table_blocks else 1,
                bbox=self._merged_bbox([b.bbox for b in table_blocks]),
                confidence=0.82,
                table_data=table_data,
            )
            for bid in block_ids:
                table_elements[bid] = table_elem
            table_block_sets.append((block_ids, table_data))

        elements: List[DocumentElement] = []
        emitted_table_ids: Set[str] = set()

        # Consecutive list-item grouping
        pending_list_items: List[Block] = []
        pending_list_numbered: bool = False

        def flush_list():
            nonlocal pending_list_items, pending_list_numbered
            if not pending_list_items:
                return
            texts = []
            for b in pending_list_items:
                lr = list_map.get(id(b))
                texts.append(lr[4] if lr else b.text)
            conf = max((list_map[id(b)][3] for b in pending_list_items
                        if id(b) in list_map), default=0.85)
            elem = DocumentElement(
                id=self._new_id(),
                type="list",
                text="\n".join(texts),
                page=pending_list_items[0].page,
                bbox=self._merged_bbox([b.bbox for b in pending_list_items]),
                confidence=conf,
                list_items=texts,
                is_numbered_list=pending_list_numbered,
            )
            elements.append(elem)
            pending_list_items = []
            pending_list_numbered = False

        for block in ordered_blocks:
            bid = id(block)

            # Check if this block is part of a detected table
            if bid in table_elements:
                table_elem = table_elements[bid]
                if table_elem.id not in emitted_table_ids:
                    flush_list()
                    elements.append(table_elem)
                    emitted_table_ids.add(table_elem.id)
                continue

            # Check heading
            h_result = heading_map.get(bid)
            if h_result and h_result[1] is not None:
                flush_list()
                level = h_result[1]
                conf = h_result[2]
                elem_type = "title" if (level == 1 and block.page == 1) else "heading"
                elem = DocumentElement(
                    id=self._new_id(),
                    type=elem_type,
                    text=block.text,
                    page=block.page,
                    bbox=block.bbox,
                    confidence=conf,
                    level=level,
                    font_size=block.font_size,
                    is_bold=block.is_bold,
                    column=block.column,
                )
                elements.append(elem)
                continue

            # Check list item
            l_result = list_map.get(bid)
            if l_result and l_result[1]:  # is_list == True
                _, is_list, is_numbered, conf, clean_text = l_result
                # Accumulate consecutive list items
                if pending_list_items and is_numbered != pending_list_numbered:
                    flush_list()
                pending_list_items.append(block)
                pending_list_numbered = is_numbered
                continue

            # Regular paragraph
            flush_list()
            if block.text.strip():
                elem = DocumentElement(
                    id=self._new_id(),
                    type="paragraph",
                    text=block.text,
                    page=block.page,
                    bbox=block.bbox,
                    confidence=0.75,
                    font_size=block.font_size,
                    is_bold=block.is_bold,
                    column=block.column,
                )
                elements.append(elem)

        flush_list()

        return DocumentResult(
            elements=elements,
            page_count=len(page_infos),
            pages=page_infos,
        )

    # ------------------------------------------------------------------
    # Helpers
    # ------------------------------------------------------------------

    @staticmethod
    def _new_id() -> str:
        return str(uuid.uuid4())[:12]

    @staticmethod
    def _merged_bbox(bboxes: List[List[float]]) -> List[float]:
        if not bboxes:
            return [0, 0, 0, 0]
        x0 = min(b[0] for b in bboxes)
        y0 = min(b[1] for b in bboxes)
        x1 = max(b[2] for b in bboxes)
        y1 = max(b[3] for b in bboxes)
        return [x0, y0, x1, y1]

    @staticmethod
    def _table_text(table_data: TableData) -> str:
        rows = []
        for row in table_data.rows:
            rows.append(" | ".join(c.text for c in row))
        return "\n".join(rows)


# fix missing import
from typing import Tuple
