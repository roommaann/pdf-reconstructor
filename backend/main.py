"""
FastAPI main application — PDF reconstruction API.
"""
from __future__ import annotations
import os
import sys
import tempfile
from pathlib import Path
from typing import List

from fastapi import FastAPI, File, UploadFile, HTTPException, Header
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, PlainTextResponse, HTMLResponse, Response
from pydantic import BaseModel

# Add backend dir to path so submodules resolve correctly
sys.path.insert(0, str(Path(__file__).parent))

from extraction.pdf_extractor import PDFExtractor, ExtractionError
from layout.line_builder import LineBuilder, BlockBuilder
from layout.column_detector import ColumnDetector, assign_columns
from layout.reading_order import sort_reading_order
from classification.heading_detector import HeadingDetector
from classification.list_detector import ListDetector
from tables.table_detector import TableDetector
from reconstruction.document_builder import DocumentBuilder
from exporters.json_exporter import export_json
from exporters.html_exporter import export_html
from exporters.markdown_exporter import export_markdown
from exporters.table_exporter import export_csv, export_all_tables_csv, export_all_tables_excel
from ai.chat_engine import chat_with_document

app = FastAPI(
    title="PDF Reconstructor API",
    description="Reconstructs semantic document structure from PDF files. Includes AI chat and table export.",
    version="1.2.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Module singletons
extractor = PDFExtractor()
line_builder = LineBuilder()
block_builder = BlockBuilder()
column_detector = ColumnDetector()
heading_detector = HeadingDetector()
list_detector = ListDetector()
table_detector = TableDetector()
doc_builder = DocumentBuilder()


# ---------------------------------------------------------------------------
# Request / Response models
# ---------------------------------------------------------------------------

class ChatRequest(BaseModel):
    question: str
    elements: List[dict]
    filename: str = "document"
    model: str = "llama-3.1-8b-instant"


# ---------------------------------------------------------------------------
# Pipeline helper
# ---------------------------------------------------------------------------

def _run_pipeline(pdf_bytes: bytes):
    """Run the full reconstruction pipeline on raw PDF bytes."""
    with tempfile.NamedTemporaryFile(suffix=".pdf", delete=False) as tmp:
        tmp.write(pdf_bytes)
        tmp_path = tmp.name

    try:
        spans, page_infos, warnings = extractor.extract(tmp_path)
        if not spans:
            return None, page_infos, warnings

        lines = line_builder.build_lines(spans)
        blocks = block_builder.build_blocks(lines)

        col_boundaries = column_detector.detect(blocks, page_infos)
        assign_columns(blocks, col_boundaries)

        for pi in page_infos:
            pi.column_boundaries = col_boundaries.get(pi.page, [])

        ordered_blocks = sort_reading_order(blocks, col_boundaries)

        heading_results = heading_detector.classify_blocks(ordered_blocks)
        list_results = list_detector.classify_blocks(ordered_blocks)
        table_results = table_detector.detect_tables(ordered_blocks)

        result = doc_builder.build(
            ordered_blocks, heading_results, list_results, table_results, page_infos
        )
        result.processing_warnings.extend(warnings)

    finally:
        os.unlink(tmp_path)

    return result, page_infos, warnings


# ---------------------------------------------------------------------------
# Core Routes
# ---------------------------------------------------------------------------

@app.get("/health")
async def health():
    return {"status": "ok", "version": "1.2.0"}


@app.post("/api/analyze")
async def analyze_pdf(file: UploadFile = File(...)):
    """Upload a PDF and receive the full reconstructed document structure as JSON."""
    if not file.filename or not file.filename.lower().endswith(".pdf"):
        raise HTTPException(status_code=400, detail="Only PDF files are accepted.")

    pdf_bytes = await file.read()
    if len(pdf_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")
    if len(pdf_bytes) > 50 * 1024 * 1024:
        raise HTTPException(status_code=413, detail="File too large (max 50 MB).")

    try:
        result, page_infos, warnings = _run_pipeline(pdf_bytes)
    except ExtractionError as e:
        raise HTTPException(status_code=422, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Processing error: {e}")

    if result is None:
        return JSONResponse({
            "page_count": len(page_infos),
            "elements": [],
            "pages": [{"page": p.page, "width": p.width, "height": p.height, "column_boundaries": []} for p in page_infos],
            "warnings": warnings,
        })

    return JSONResponse(result.to_dict())


# ---------------------------------------------------------------------------
# Export Routes
# ---------------------------------------------------------------------------

@app.post("/api/export/json")
async def export_as_json(file: UploadFile = File(...)):
    pdf_bytes = await file.read()
    result, _, _ = _run_pipeline(pdf_bytes)
    if result is None:
        return PlainTextResponse("{}")
    return PlainTextResponse(export_json(result), media_type="application/json")


@app.post("/api/export/html")
async def export_as_html(file: UploadFile = File(...)):
    pdf_bytes = await file.read()
    result, _, _ = _run_pipeline(pdf_bytes)
    if result is None:
        return HTMLResponse("<html><body></body></html>")
    return HTMLResponse(export_html(result))


@app.post("/api/export/markdown")
async def export_as_markdown(file: UploadFile = File(...)):
    pdf_bytes = await file.read()
    result, _, _ = _run_pipeline(pdf_bytes)
    if result is None:
        return PlainTextResponse("")
    return PlainTextResponse(export_markdown(result), media_type="text/markdown")


@app.post("/api/export/csv")
async def export_as_csv(file: UploadFile = File(...)):
    """Export all detected tables as a single merged CSV file."""
    pdf_bytes = await file.read()
    try:
        result, _, _ = _run_pipeline(pdf_bytes)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Processing error: {e}")

    if result is None:
        csv_bytes = b"No extractable text found in this PDF.\n"
    else:
        csv_bytes = export_all_tables_csv(result)

    return Response(
        content=csv_bytes,
        media_type="text/csv",
        headers={"Content-Disposition": "attachment; filename=tables.csv"},
    )


@app.post("/api/export/excel")
async def export_as_excel(file: UploadFile = File(...)):
    """Export all detected tables as a multi-sheet Excel workbook (.xlsx)."""
    pdf_bytes = await file.read()
    try:
        result, _, _ = _run_pipeline(pdf_bytes)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Processing error: {e}")

    if result is None:
        raise HTTPException(status_code=422, detail="No extractable text found in this PDF.")

    xlsx_bytes = export_all_tables_excel(result)

    return Response(
        content=xlsx_bytes,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": "attachment; filename=tables.xlsx"},
    )


# ---------------------------------------------------------------------------
# AI Chat Route
# ---------------------------------------------------------------------------

@app.post("/api/chat")
async def chat_with_document_route(
    request: ChatRequest,
    x_groq_api_key: str = Header(..., alias="X-Groq-Api-Key"),
):
    """
    Ask a natural language question about the reconstructed document.
    Requires a free Groq API key passed in the X-Groq-Api-Key header.
    Get yours at: https://console.groq.com
    """
    if not request.question.strip():
        raise HTTPException(status_code=400, detail="Question cannot be empty.")

    if not x_groq_api_key or len(x_groq_api_key) < 10:
        raise HTTPException(
            status_code=401,
            detail="A Groq API key is required. Get a free key at https://console.groq.com"
        )

    if not request.elements:
        raise HTTPException(
            status_code=400,
            detail="No document elements provided. Please analyze a PDF first."
        )

    try:
        response = await chat_with_document(
            question=request.question,
            elements=request.elements,
            api_key=x_groq_api_key,
            doc_filename=request.filename,
            model=request.model,
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"AI chat error: {e}")

    return JSONResponse({
        "answer": response.answer,
        "citations": [
            {
                "element_id": c.element_id,
                "page": c.page,
                "bbox": c.bbox,
                "text_snippet": c.text_snippet,
                "element_type": c.element_type,
            }
            for c in response.citations
        ],
        "model": response.model,
        "tokens_used": response.tokens_used,
    })


if __name__ == "__main__":
    import uvicorn
    uvicorn.run("main:app", host="0.0.0.0", port=8000, reload=True)
