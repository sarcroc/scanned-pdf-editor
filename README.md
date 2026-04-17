# Scanned PDF Editor

OCR-powered web application to extract text from scanned PDFs, edit it in-browser, and export a new searchable PDF.

```
Tech Stack
  Backend  : Python · FastAPI · pytesseract · pdf2image · ReportLab
  Frontend : React 18 · Axios · IBM Plex Mono / Syne (Google Fonts)
```

---

## Project Structure

```
scanned-pdf-editor/
├── backend/
│   ├── main.py              # FastAPI app (OCR + PDF generation)
│   └── requirements.txt     # Python dependencies
│
└── frontend/
    ├── public/
    │   └── index.html
    ├── src/
    │   ├── App.js            # Root component & state management
    │   ├── App.css
    │   ├── index.js
    │   ├── index.css         # Global CSS variables & reset
    │   └── components/
    │       ├── UploadPanel.js   # Drag-and-drop upload
    │       ├── UploadPanel.css
    │       ├── EditorPanel.js   # Text editor + stats
    │       ├── EditorPanel.css
    │       ├── StatusBar.js     # Success / error messages
    │       └── StatusBar.css
    └── package.json
```

---

## System Prerequisites

Before running the app, install these system-level tools:

### 1 · Tesseract OCR engine

| OS | Command |
|----|---------|
| macOS | `brew install tesseract` |
| Ubuntu / Debian | `sudo apt-get install tesseract-ocr` |
| Windows | Download installer from https://github.com/UB-Mannheim/tesseract/wiki |

Verify: `tesseract --version`

### 2 · Poppler (used by pdf2image)

| OS | Command |
|----|---------|
| macOS | `brew install poppler` |
| Ubuntu / Debian | `sudo apt-get install poppler-utils` |
| Windows | Download from https://github.com/oschwartz10612/poppler-windows/releases, add `bin/` to PATH |

Verify: `pdftoppm -v`

### 3 · Node.js ≥ 18 & npm

Download from https://nodejs.org/

---

## Backend Setup

```bash
# 1. Enter the backend directory
cd scanned-pdf-editor/backend

# 2. Create and activate a virtual environment
python -m venv venv

# macOS / Linux
source venv/bin/activate

# Windows (PowerShell)
venv\Scripts\Activate.ps1

# 3. Install Python dependencies
pip install -r requirements.txt

# 4. Start the FastAPI server
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at **http://localhost:8000**  
Interactive docs: **http://localhost:8000/docs**

---

## Frontend Setup

Open a **new terminal tab/window**:

```bash
# 1. Enter the frontend directory
cd scanned-pdf-editor/frontend

# 2. Install npm packages
npm install

# 3. Start the React dev server
npm start
```

The app will open automatically at **http://localhost:3000**

---

## Full Application Flow

```
User uploads scanned PDF
        │
        ▼
React (UploadPanel) ──POST /upload──► FastAPI
                                          │
                                    pdf2image converts
                                    each page → PNG
                                          │
                                    pytesseract runs
                                    OCR on each image
                                          │
                                    Returns combined text
        │◄──────────────────────────────┘
        ▼
Extracted text shown in EditorPanel (textarea)
        │
User edits text
        │
        ▼
React ──POST /generate──► FastAPI
                               │
                          ReportLab builds
                          a new PDF preserving
                          line breaks & page markers
                               │
                          Returns PDF blob
        │◄────────────────────┘
        ▼
Browser downloads "edited_document.pdf"
```

---

## API Reference

### `POST /upload`

Accepts a scanned PDF and returns OCR-extracted text.

**Request**: `multipart/form-data` with field `file` (PDF)

**Response**:
```json
{
  "success": true,
  "page_count": 3,
  "text": "Extracted text from all pages..."
}
```

---

### `POST /generate`

Accepts edited text and returns a new PDF file.

**Request body**:
```json
{ "text": "The edited text content..." }
```

**Response**: `application/pdf` binary stream (triggers download)

---

## Tips for Best OCR Results

- Use scans with at least 300 DPI resolution
- Ensure good contrast (dark text on white background)
- Avoid skewed or rotated pages (or pre-deskew them)
- For non-English text, install the relevant Tesseract language pack:
  ```bash
  # Example: Hindi
  sudo apt-get install tesseract-ocr-hin
  ```
  Then change `lang="eng"` to `lang="hin"` in `main.py`.

---

## Common Issues

| Problem | Solution |
|---------|----------|
| `tesseract not found` | Install Tesseract and ensure it's on your PATH |
| `pdftoppm not found` | Install Poppler and ensure it's on your PATH |
| CORS error in browser | Make sure the backend is running on port 8000 |
| OCR returns empty text | PDF may not be image-based; try a higher DPI scan |
| Slow OCR on large PDFs | Normal — 300 DPI images are large; wait ~30–60s per page |
