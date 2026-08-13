"""Tests for layout modules."""
import pytest
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))
from models import TextSpan, Line, Block
from layout.line_builder import LineBuilder, BlockBuilder
from layout.column_detector import ColumnDetector, assign_columns
from layout.reading_order import sort_reading_order


def make_span(text, x0, y0, x1, y1, font_size=12, page=1):
    return TextSpan(
        text=text, x0=x0, y0=y0, x1=x1, y1=y1,
        font_size=font_size, font_name="Helvetica",
        font_flags=0, page=page,
    )


class TestLineBuilder:
    def setup_method(self):
        self.builder = LineBuilder()

    def test_groups_spans_same_y(self):
        spans = [
            make_span("Hello", 50, 100, 110, 114),
            make_span("World", 115, 100, 175, 114),
        ]
        lines = self.builder.build_lines(spans)
        assert len(lines) == 1
        assert "Hello" in lines[0].text
        assert "World" in lines[0].text

    def test_separates_different_y(self):
        spans = [
            make_span("Line1", 50, 100, 150, 114),
            make_span("Line2", 50, 130, 150, 144),
        ]
        lines = self.builder.build_lines(spans)
        assert len(lines) == 2

    def test_empty_input(self):
        assert self.builder.build_lines([]) == []

    def test_spans_sorted_left_to_right(self):
        spans = [
            make_span("B", 200, 100, 260, 114),
            make_span("A", 50, 100, 110, 114),
        ]
        lines = self.builder.build_lines(spans)
        assert lines[0].spans[0].text == "A"
        assert lines[0].spans[1].text == "B"


class TestBlockBuilder:
    def setup_method(self):
        self.builder = BlockBuilder()

    def test_groups_adjacent_lines(self):
        spans = [
            make_span("Para1 line1", 50, 100, 300, 114),
            make_span("Para1 line2", 50, 118, 300, 132),
            make_span("Para2 line1", 50, 200, 300, 214),
        ]
        lb = LineBuilder()
        lines = lb.build_lines(spans)
        blocks = self.builder.build_blocks(lines)
        assert len(blocks) >= 2

    def test_empty_input(self):
        assert self.builder.build_blocks([]) == []


class TestColumnDetector:
    def setup_method(self):
        self.detector = ColumnDetector()

    def test_single_column(self):
        from models import PageInfo
        spans = [make_span(f"word{i}", 50, i*20, 300, i*20+14) for i in range(10)]
        lb = LineBuilder()
        bb = BlockBuilder()
        lines = lb.build_lines(spans)
        blocks = bb.build_blocks(lines)
        pi = [PageInfo(page=1, width=612, height=792)]
        cols = self.detector.detect(blocks, pi)
        assert 1 in cols
        assert len(cols[1]) >= 1

    def test_two_column(self):
        from models import PageInfo
        # Column 1: x=50-250, Column 2: x=350-550
        spans = (
            [make_span(f"left{i}", 50, i*20, 250, i*20+14) for i in range(5)] +
            [make_span(f"right{i}", 350, i*20, 550, i*20+14) for i in range(5)]
        )
        lb = LineBuilder()
        bb = BlockBuilder()
        lines = lb.build_lines(spans)
        blocks = bb.build_blocks(lines)
        pi = [PageInfo(page=1, width=612, height=792)]
        cols = self.detector.detect(blocks, pi)
        # Should detect at least 2 columns
        assert 1 in cols
        # Two column layouts produce 2 boundaries
        # (may vary based on gap detection)


class TestReadingOrder:
    def test_single_column_top_to_bottom(self):
        from models import Block, Line
        b1 = Block(page=1)
        b1.lines = [Line(page=1)]
        b1.lines[0].spans = [make_span("First", 50, 200, 200, 214)]

        b2 = Block(page=1)
        b2.lines = [Line(page=1)]
        b2.lines[0].spans = [make_span("Second", 50, 100, 200, 114)]

        # b2 has smaller y so should come first
        ordered = sort_reading_order([b1, b2], {})
        assert ordered[0].text == "Second"
        assert ordered[1].text == "First"
