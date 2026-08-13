"""
Heading detection using font size, weight, spacing, case, and numbering heuristics.
"""
from __future__ import annotations
import re
from typing import List, Tuple, Optional
import statistics
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from models import Block


# Regex patterns for numbered headings
_NUMBERED_HEADING_RE = re.compile(
    r"^(\d{1,2}\.){1,3}\s|"          # 1. / 1.1. / 1.1.1.
    r"^[A-Z]\.\s|"                    # A.
    r"^(Chapter|Section|Part)\s+\d",  # Chapter 1
    re.IGNORECASE,
)

_ROMAN_RE = re.compile(r"^(I|II|III|IV|V|VI|VII|VIII|IX|X)\.\s", re.IGNORECASE)


class HeadingDetector:
    """
    Scores each block as a potential heading and assigns a level (1-3).
    Returns (level, confidence) or (None, 0.0) for non-headings.
    """

    def __init__(self, heading_threshold: float = 0.5):
        self.heading_threshold = heading_threshold

    def classify_blocks(
        self, blocks: List[Block]
    ) -> List[Tuple[Block, Optional[int], float]]:
        """
        Returns list of (block, level_or_None, confidence).
        level: 1=title/h1, 2=h2, 3=h3
        """
        if not blocks:
            return []

        # Gather font size statistics across all blocks
        all_sizes = []
        for b in blocks:
            if b.font_size > 0:
                all_sizes.append(b.font_size)

        if all_sizes:
            median_size = statistics.median(all_sizes)
            max_size = max(all_sizes)
        else:
            median_size = 12.0
            max_size = 12.0

        results = []
        for block in blocks:
            level, conf = self._score_block(block, median_size, max_size)
            results.append((block, level, conf))

        return results

    def _score_block(
        self, block: Block, median_size: float, max_size: float
    ) -> Tuple[Optional[int], float]:
        text = block.text.strip()
        if not text:
            return None, 0.0

        scores: List[float] = []
        font_size = block.font_size

        # 1. Font size relative to page median
        if median_size > 0:
            size_ratio = font_size / median_size
        else:
            size_ratio = 1.0

        if size_ratio >= 2.0:
            scores.append(0.95)
        elif size_ratio >= 1.6:
            scores.append(0.80)
        elif size_ratio >= 1.3:
            scores.append(0.65)
        elif size_ratio >= 1.15:
            scores.append(0.45)
        else:
            scores.append(0.0)

        # 2. Bold
        if block.is_bold:
            scores.append(0.30)
        else:
            scores.append(0.0)

        # 3. Short text (headings are usually short)
        word_count = len(text.split())
        if word_count <= 6:
            scores.append(0.25)
        elif word_count <= 12:
            scores.append(0.10)
        else:
            scores.append(-0.20)  # long text unlikely to be heading

        # 4. ALL CAPS or Title Case
        if text.isupper() and len(text) > 2:
            scores.append(0.20)
        elif text.istitle():
            scores.append(0.10)

        # 5. Numbered heading pattern
        if _NUMBERED_HEADING_RE.match(text) or _ROMAN_RE.match(text):
            scores.append(0.25)

        # 6. Ends without punctuation (headings rarely end with periods)
        if text and text[-1] not in ".,:;?!":
            scores.append(0.05)
        else:
            scores.append(-0.10)

        # 7. Single-line block
        if block.line_count == 1:
            scores.append(0.10)

        confidence = min(1.0, max(0.0, sum(scores)))

        if confidence < self.heading_threshold:
            return None, confidence

        # Determine level from size ratio
        if size_ratio >= 1.8 or (max_size > 0 and font_size >= max_size * 0.95):
            level = 1
        elif size_ratio >= 1.3:
            level = 2
        else:
            level = 3

        # If text looks like a document title (single line, very large, page 1)
        # elevate to "title"
        return level, confidence
