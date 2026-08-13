# PDF → Structured Document Reconstruction

A full-stack web application that reconstructs semantic document structure from raw PDF text positions and formatting using **geometry + heuristics** (no paid APIs).

## 📦 Project Structure

```
pdf-reconstructor/
├── backend/
│   ├── extraction/         # PyMuPDF text extraction
│   ├── layout/             # Line/block/column/reading-order
│   ├── classification/     # Heading + list detection
│   ├── tables/             # Table detection & reconstruction
│   ├── reconstruction/     # Document element assembly
│   ├── exporters/          # JSON / HTML / Markdown export
│   ├── tests/              # pytest test suite
│   └── main.py             # FastAPI app
├── frontend/
│   ├── src/
│   │   ├── components/     # React UI components
│   │   ├── pages/          # HomePage + ViewerPage
│   │   ├── hooks/          # useDocumentAnalysis, usePDFViewer
│   │   └── services/       # Axios API layer
│   └── package.json
├── requirements.txt
├── docker-compose.yml
└── README.md
```

## 🚀 Quick Start (Local)

### Prerequisites
- Python 3.11+
- Node.js 20+

### 1. Backend

```bash
cd backend
python -m venv venv

# Windows:
venv\Scripts\activate
# macOS/Linux:
source venv/bin/activate

pip install -r ../requirements.txt
uvicorn main:app --reload --port 8000
```

Backend runs at: http://localhost:8000  
API docs: http://localhost:8000/docs

### 2. Frontend

```bash
cd frontend
npm install
npm run dev
```

Frontend runs at: http://localhost:5173

### 3. Docker (optional)

```bash
docker-compose up --build
```

## 🧪 Running Tests

```bash
cd backend
python -m pytest tests/ -v
```

## 🔌 API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| `GET`  | `/health` | Health check |
| `POST` | `/api/analyze` | Upload PDF → full JSON result |
| `POST` | `/api/export/json` | Upload PDF → JSON export |
| `POST` | `/api/export/html` | Upload PDF → HTML export |
| `POST` | `/api/export/markdown` | Upload PDF → Markdown export |

### Example JSON Response

```json
{
  "page_count": 5,
  "elements": [
    {
      "id": "abc123",
      "type": "heading",
      "level": 1,
      "text": "Introduction",
      "page": 1,
      "bbox": [72, 120, 540, 145],
      "confidence": 0.92
    },
    {
      "id": "def456",
      "type": "paragraph",
      "text": "This paper presents...",
      "page": 1,
      "bbox": [72, 160, 540, 230],
      "confidence": 0.75
    }
  ],
  "pages": [
    { "page": 1, "width": 612, "height": 792, "column_boundaries": [[0, 612]] }
  ],
  "warnings": []
}
```

## 🧠 Pipeline

```
PDF Upload
  → PyMuPDF text span extraction (x/y/font_size/font_flags)
  → Line grouping (y-proximity clustering)
  → Block grouping (vertical gap detection)
  → Column detection (histogram gap analysis)
  → Column assignment per block
  → Reading order sorting (column-then-y)
  → Heading classification (font size ratio + bold + text heuristics)
  → List detection (bullet char + regex patterns)
  → Table detection (x-alignment clustering + ruled lines)
  → Document assembly → DocumentElement[]
  → Export (JSON / HTML / Markdown)
```

## 🎨 UI Features

- **Drag-and-drop** PDF upload
- **PDF.js** viewer with zoom/pan controls
- **SVG bounding-box overlays** color-coded by element type
- **Structure tree** grouped by page, collapsible
- **Bidirectional selection**: click element → highlight in PDF, click in PDF → select in tree
- **Confidence scores** shown for every element
- **Export panel** with syntax-highlighted JSON/HTML/Markdown preview + download

## 📋 Detected Element Types

| Type | Detection Method |
|------|-----------------|
| `title` | Largest font on page 1, single line, high bold |
| `heading` | Font size > median, bold, short text, numbered patterns |
| `paragraph` | Default fallback for multi-line text blocks |
| `list` | Bullet chars (•‣▸●…), ordered patterns (1. a. i.) |
| `table` | X-alignment clustering + ruled vector lines |

## ⚙️ Handling Edge Cases

- **Image-only PDFs**: detected (no text extracted), warning returned
- **Encrypted PDFs**: raises `ExtractionError` with clear message
- **Empty pages**: skipped with warning
- **Multi-column**: histogram gap analysis detects columns, reading order preserved
- **Corrupted PDFs**: PyMuPDF error caught and re-raised as HTTP 422

## 🛠️ Tech Stack

| Layer | Technologies |
|-------|-------------|
| Backend | Python 3.11, FastAPI, PyMuPDF, NumPy, scikit-learn, SciPy |
| Frontend | React 18, Vite, Tailwind CSS v3, PDF.js, Axios |
| Testing | pytest, pytest-asyncio |
| Infra | Docker, docker-compose |
