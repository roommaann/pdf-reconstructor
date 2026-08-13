"""Tests for classification modules."""
import pytest
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from models import TextSpan, Line, Block
from classification.heading_detector import HeadingDetector
from classification.list_detector import ListDetector


def make_block(text, font_size=12, is_bold_flag=False, page=1, y0=100):
    span = TextSpan(
        text=text, x0=50, y0=y0, x1=400, y1=y0+font_size,
        font_size=font_size, font_name="Helvetica",
        font_flags=16 if is_bold_flag else 0, page=page,
    )
    line = Line(spans=[span], page=page)
    return Block(lines=[line], page=page)


class TestHeadingDetector:
    def setup_method(self):
        self.detector = HeadingDetector(heading_threshold=0.4)

    def test_large_font_is_heading(self):
        blocks = [
            make_block("Introduction", font_size=24, is_bold_flag=True),
            make_block("Body text goes here and has more words.", font_size=12),
        ]
        results = self.detector.classify_blocks(blocks)
        # First block should be classified as heading
        _, level, conf = results[0]
        assert level is not None
        assert conf > 0.5

    def test_body_text_not_heading(self):
        blocks = [
            make_block("Introduction", font_size=24),
            make_block("This is a long body paragraph that should not be a heading at all because it has many words.", font_size=12),
        ]
        results = self.detector.classify_blocks(blocks)
        _, level, conf = results[1]
        assert level is None

    def test_numbered_heading(self):
        blocks = [
            make_block("1.1 Background", font_size=14, is_bold_flag=True),
            make_block("body", font_size=12),
        ]
        results = self.detector.classify_blocks(blocks)
        _, level, conf = results[0]
        assert level is not None

    def test_empty_blocks(self):
        assert self.detector.classify_blocks([]) == []


class TestListDetector:
    def setup_method(self):
        self.detector = ListDetector()

    def test_bullet_detection(self):
        block = make_block("• First item in the list")
        is_list, is_numbered, conf, clean = self.detector.classify(block)
        assert is_list is True
        assert is_numbered is False
        assert conf > 0.8
        assert "•" not in clean

    def test_dash_bullet(self):
        block = make_block("- Another bullet item")
        is_list, is_numbered, conf, clean = self.detector.classify(block)
        assert is_list is True

    def test_numbered_list(self):
        block = make_block("1. First numbered item")
        is_list, is_numbered, conf, clean = self.detector.classify(block)
        assert is_list is True
        assert is_numbered is True

    def test_letter_list(self):
        block = make_block("a. Letter list item")
        is_list, is_numbered, conf, clean = self.detector.classify(block)
        assert is_list is True
        assert is_numbered is True

    def test_regular_text(self):
        block = make_block("This is a regular paragraph without any list marker.")
        is_list, is_numbered, conf, clean = self.detector.classify(block)
        assert is_list is False
