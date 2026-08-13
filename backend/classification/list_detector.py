"""
List detection: identifies bullet and numbered list items.
"""
from __future__ import annotations
import re
from typing import List, Tuple, Optional
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from models import Block


# Bullet characters
_BULLET_CHARS = set("•‣▸▶◆◇○●■□◦–—-*›»")

# Ordered list patterns
_ORDERED_RE = re.compile(
    r"^(\d{1,3}[\.\)]\s)|"          # 1. / 1) / 12.
    r"^([a-z][\.\)]\s)|"            # a. / b)
    r"^([ivxlIVXL]+[\.\)]\s)",      # i. / ii. / III.
)

# Unordered bullet pattern
_UNORDERED_RE = re.compile(r"^[•‣▸▶◆◇○●■□◦›»]\s*")


class ListDetector:
    """
    Detects bullet and numbered list items in blocks.
    Returns (is_list, is_numbered, confidence, cleaned_text).
    """

    def classify(
        self, block: Block
    ) -> Tuple[bool, bool, float, str]:
        """
        Returns:
            is_list      – True if block is a list item
            is_numbered  – True if ordered/numbered
            confidence   – 0-1
            clean_text   – text with bullet/number stripped
        """
        text = block.text.strip()
        if not text:
            return False, False, 0.0, text

        first_char = text[0] if text else ""

        # Check unordered
        if first_char in _BULLET_CHARS or _UNORDERED_RE.match(text):
            clean = _UNORDERED_RE.sub("", text).strip()
            return True, False, 0.90, clean

        # Check ordered
        m = _ORDERED_RE.match(text)
        if m:
            prefix = m.group(0)
            clean = text[len(prefix):].strip()
            return True, True, 0.88, clean

        # Heuristic: indented short block with similar x0 to neighbours
        # (handled at the document builder level by grouping consecutive items)

        return False, False, 0.0, text

    def classify_blocks(
        self, blocks: List[Block]
    ) -> List[Tuple[Block, bool, bool, float, str]]:
        """
        Returns list of (block, is_list, is_numbered, confidence, clean_text).
        """
        return [
            (block, *self.classify(block))
            for block in blocks
        ]
