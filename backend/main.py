"""
Scanned PDF Editor - Backend
FastAPI server that handles OCR extraction and PDF generation.
"""

import io
import os
import tempfile
from typing import List

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import StreamingResponse
from pydantic import BaseModel

# OCR & PDF processing libraries
import pytesseract
from pdf2image import convert_from_bytes
from PIL import Image
from reportlab.lib.pagesizes import A4
from reportlab.lib.styles import ParagraphStyle, getSampleStyleSheet
from reportlab.lib.units import mm
from reportlab.platypus import Paragraph, SimpleDocTemplate, Spacer
from reportlab.lib.enums import TA_LEFT

# ── App setup ──────────────────────────────────────────────────────────────────

app = FastAPI(
    title="Scanned PDF Editor API",
    description="Upload a scanned PDF, extract text via OCR, edit, and re-export as PDF.",
    version="1.0.0",
)

# Allow requests from the React dev server (localhost:3000)
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3000", "http://127.0.0.1:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# ── Pydantic models ────────────────────────────────────────────────────────────

class GenerateRequest(BaseModel):
    """Payload sent by the frontend to generate a new PDF."""
    text: str  # The (possibly edited) text content


# ── Helper functions ───────────────────────────────────────────────────────────

def pdf_bytes_to_images(pdf_bytes: bytes) -> List[Image.Image]:
    """
    Convert raw PDF bytes into a list of PIL Images (one per page).
    Uses pdf2image / poppler under the hood.
    """
    try:
        images = convert_from_bytes(
            pdf_bytes,
            dpi=300,          # Higher DPI → better OCR accuracy
            fmt="PNG",
        )
        return images
    except Exception as exc:
        raise HTTPException(
            status_code=422,
            detail=f"Failed to convert PDF to images: {str(exc)}",
        )


def extract_text_from_images(images: List[Image.Image]) -> str:
    """
    Run pytesseract OCR on each page image and concatenate the results.
    Pages are separated by a form-feed character so we can later split them
    if needed; we normalise that to a blank line in the returned string.
    """
    page_texts: List[str] = []

    for page_num, image in enumerate(images, start=1):
        try:
            # --psm 6: assume a single uniform block of text (good for docs)
            text = pytesseract.image_to_string(
                image,
                config="--psm 6",
                lang="eng",
            )
            page_texts.append(text.strip())
        except Exception as exc:
            raise HTTPException(
                status_code=500,
                detail=f"OCR failed on page {page_num}: {str(exc)}",
            )

    # Join pages with a clear separator
    return "\n\n--- Page Break ---\n\n".join(page_texts)


def build_pdf_from_text(text: str) -> bytes:
    """
    Generate a new, searchable PDF from plain text using ReportLab.
    Preserves line breaks and handles long paragraphs gracefully.
    Returns the PDF as raw bytes.
    """
    buffer = io.BytesIO()

    # Document with sensible margins
    doc = SimpleDocTemplate(
        buffer,
        pagesize=A4,
        leftMargin=20 * mm,
        rightMargin=20 * mm,
        topMargin=20 * mm,
        bottomMargin=20 * mm,
    )

    # Define a body style
    body_style = ParagraphStyle(
        name="Body",
        fontName="Helvetica",
        fontSize=11,
        leading=16,          # Line height
        spaceAfter=4,
        alignment=TA_LEFT,
        wordWrap="LTR",
    )

    separator_style = ParagraphStyle(
        name="Separator",
        fontName="Helvetica-Oblique",
        fontSize=9,
        leading=14,
        textColor="#888888",
        spaceAfter=6,
        alignment=TA_LEFT,
    )

    story = []

    # Split on real line breaks; each line becomes its own Paragraph so
    # ReportLab handles word-wrapping correctly while preserving blank lines.
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith("---") and "Page Break" in stripped:
            # Render page separators in a lighter style
            story.append(Paragraph(stripped, separator_style))
        elif stripped == "":
            # Blank line → small vertical spacer
            story.append(Spacer(1, 6))
        else:
            # Escape any XML special characters so ReportLab doesn't choke
            safe_line = (
                stripped
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
            )
            story.append(Paragraph(safe_line, body_style))

    doc.build(story)
    buffer.seek(0)
    return buffer.read()


# ── Routes ─────────────────────────────────────────────────────────────────────

@app.get("/")
async def health_check():
    """Simple health-check endpoint."""
    return {"status": "ok", "message": "Scanned PDF Editor API is running."}


@app.post("/upload")
async def upload_pdf(file: UploadFile = File(...)):
    """
    Accept a scanned PDF, convert each page to an image, run OCR,
    and return the combined extracted text.

    - **file**: PDF file (multipart/form-data)
    """
    # Validate MIME type
    if file.content_type not in ("application/pdf", "application/octet-stream"):
        # Some browsers send octet-stream for PDF – we allow it but double-check extension
        if not (file.filename or "").lower().endswith(".pdf"):
            raise HTTPException(
                status_code=400,
                detail="Invalid file type. Please upload a PDF file.",
            )

    # Read the uploaded file into memory
    pdf_bytes = await file.read()
    if len(pdf_bytes) == 0:
        raise HTTPException(status_code=400, detail="Uploaded file is empty.")

    # Convert PDF pages → images
    images = pdf_bytes_to_images(pdf_bytes)

    if not images:
        raise HTTPException(
            status_code=422,
            detail="No pages could be extracted from the PDF.",
        )

    # Run OCR across all pages
    extracted_text = extract_text_from_images(images)

    return {
        "success": True,
        "page_count": len(images),
        "text": extracted_text,
    }


@app.post("/generate")
async def generate_pdf(payload: GenerateRequest):
    """
    Accept edited text and return a new, downloadable PDF.

    - **text**: The edited text content (JSON body)
    """
    if not payload.text or not payload.text.strip():
        raise HTTPException(status_code=400, detail="Text content cannot be empty.")

    try:
        pdf_bytes = build_pdf_from_text(payload.text)
    except Exception as exc:
        raise HTTPException(
            status_code=500,
            detail=f"PDF generation failed: {str(exc)}",
        )

    # Stream the PDF back so the browser downloads it directly
    return StreamingResponse(
        io.BytesIO(pdf_bytes),
        media_type="application/pdf",
        headers={
            "Content-Disposition": 'attachment; filename="edited_document.pdf"',
            "Content-Length": str(len(pdf_bytes)),
        },
    )
