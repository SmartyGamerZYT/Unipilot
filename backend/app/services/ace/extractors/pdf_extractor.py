"""PDF text extractor using PyMuPDF (when available) with pypdf + OCR/Gemini Vision fallback."""

import io
from typing import List

from pypdf import PdfReader

from backend.app.services.ace.schemas import ExtractedSegment
from backend.app.services.ace.extractors.base import ExtractionError
from backend.app.services.ace.extractors.ocr import extract_text_with_ocr

MIN_TEXT_CHARS_PER_PAGE = 25


def _extract_with_pypdf(file_bytes: bytes, filename: str) -> List[ExtractedSegment]:
    try:
        reader = PdfReader(io.BytesIO(file_bytes))
    except Exception as exc:
        raise ExtractionError(f"Invalid or corrupted PDF file '{filename}': {exc}") from exc

    if len(reader.pages) == 0:
        raise ExtractionError(f"PDF file '{filename}' has 0 pages.")

    segments: List[ExtractedSegment] = []
    for page_idx, page in enumerate(reader.pages):
        page_num = page_idx + 1
        text = (page.extract_text() or "").strip()
        if text:
            segments.append(
                ExtractedSegment(
                    source_filename=filename,
                    source_type="pdf",
                    page_number=page_num,
                    section_label=f"Page {page_num}",
                    extraction_method="pypdf",
                    status="extracted",
                    text=text,
                )
            )
        else:
            segments.append(
                ExtractedSegment(
                    source_filename=filename,
                    source_type="pdf",
                    page_number=page_num,
                    section_label=f"Page {page_num}",
                    extraction_method="none",
                    status="empty",
                    warning=f"Page {page_num} contains no extractable text.",
                    text="",
                )
            )
    return segments


def extract_pdf(
    file_bytes: bytes,
    filename: str = "document.pdf",
    enable_ocr: bool = True,
    enable_vision_fallback: bool = True,
) -> List[ExtractedSegment]:
    if not file_bytes:
        raise ExtractionError("PDF file is empty.")

    try:
        import pymupdf
    except ImportError:
        return _extract_with_pypdf(file_bytes, filename)

    segments: List[ExtractedSegment] = []
    try:
        doc = pymupdf.open(stream=file_bytes, filetype="pdf")
    except Exception as exc:
        raise ExtractionError(f"Invalid or corrupted PDF file '{filename}': {exc}") from exc

    try:
        if len(doc) == 0:
            raise ExtractionError(f"PDF file '{filename}' has 0 pages.")

        for page_idx in range(len(doc)):
            page = doc[page_idx]
            page_num = page_idx + 1
            text = (page.get_text("text") or "").strip()
            method = "pymupdf"
            warning = None

            if len(text) < MIN_TEXT_CHARS_PER_PAGE and enable_ocr:
                pix = page.get_pixmap(dpi=180)
                img_bytes = pix.tobytes("png")
                ocr_text, ocr_method, ocr_warning = extract_text_with_ocr(
                    image_bytes=img_bytes,
                    mime_type="image/png",
                    enable_vision_fallback=enable_vision_fallback,
                    context_label=f"PDF '{filename}' page {page_num}",
                )
                if ocr_text:
                    text = ocr_text
                    method = ocr_method
                    warning = ocr_warning
                elif not text:
                    method = "none"
                    warning = ocr_warning or f"No extractable text found on page {page_num}."
                else:
                    warning = ocr_warning

            if text:
                segments.append(
                    ExtractedSegment(
                        source_filename=filename,
                        source_type="pdf",
                        page_number=page_num,
                        section_label=f"Page {page_num}",
                        extraction_method=method,
                        status="extracted",
                        warning=warning,
                        text=text,
                    )
                )
            else:
                segments.append(
                    ExtractedSegment(
                        source_filename=filename,
                        source_type="pdf",
                        page_number=page_num,
                        section_label=f"Page {page_num}",
                        extraction_method="none",
                        status="empty",
                        warning=warning or f"Page {page_num} contains no extractable text.",
                        text="",
                    )
                )
    finally:
        doc.close()

    return segments
