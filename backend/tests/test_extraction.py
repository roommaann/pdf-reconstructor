"""
Tests for the PDF extraction module.
"""
import pytest
import sys, os
sys.path.insert(0, os.path.join(os.path.dirname(__file__), '..'))

from extraction.pdf_extractor import PDFExtractor, ExtractionError
from models import TextSpan


class TestPDFExtractor:
    def setup_method(self):
        self.extractor = PDFExtractor()

    def test_raises_on_missing_file(self):
        with pytest.raises(ExtractionError):
            self.extractor.extract("/nonexistent/path/file.pdf")

    def test_raises_on_invalid_file(self, tmp_path):
        bad_pdf = tmp_path / "bad.pdf"
        bad_pdf.write_bytes(b"not a pdf")
        with pytest.raises(ExtractionError):
            self.extractor.extract(bad_pdf)

    def test_extract_real_pdf(self, tmp_path):
        """Create a minimal PDF in memory using PyMuPDF and test extraction."""
        import fitz
        doc = fitz.open()
        page = doc.new_page(width=612, height=792)
        page.insert_textbox(fitz.Rect(72, 72, 300, 100), "Hello World")
        page.insert_textbox(fitz.Rect(72, 120, 500, 200), "This is a paragraph of body text.")
        pdf_path = tmp_path / "test.pdf"
        doc.save(str(pdf_path))
        doc.close()

        spans, page_infos, warnings = self.extractor.extract(pdf_path)

        assert len(spans) > 0
        assert any("Hello World" in s.text for s in spans)
        assert page_infos[0].page == 1
        assert page_infos[0].width == pytest.approx(612, abs=1)

    def test_span_has_required_fields(self, tmp_path):
        import fitz
        doc = fitz.open()
        page = doc.new_page()
        page.insert_textbox(fitz.Rect(100, 100, 300, 150), "Test")
        pdf_path = tmp_path / "test.pdf"
        doc.save(str(pdf_path))
        doc.close()

        spans, _, _ = self.extractor.extract(pdf_path)
        assert len(spans) > 0
        s = spans[0]
        assert isinstance(s, TextSpan)
        assert s.page == 1
        assert s.x0 >= 0
        assert s.y0 >= 0
        assert s.font_size > 0

    def test_image_only_pdf_warning(self, tmp_path):
        """A PDF with only images should return no spans but a warning."""
        import fitz
        doc = fitz.open()
        page = doc.new_page(width=612, height=792)
        # Don't add any text — just create an empty page
        pdf_path = tmp_path / "empty.pdf"
        doc.save(str(pdf_path))
        doc.close()

        spans, _, warnings = self.extractor.extract(pdf_path)
        assert len(spans) == 0
        assert len(warnings) > 0
