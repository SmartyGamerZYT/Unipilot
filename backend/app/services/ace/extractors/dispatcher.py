"""File type validation and extraction dispatcher."""

from pathlib import Path
from typing import List

from backend.app.services.ace.schemas import ExtractedSegment, ExtractionResult
from backend.app.services.ace.extractors.base import ExtractionError
from backend.app.services.ace.extractors.docx_extractor import extract_docx
from backend.app.services.ace.extractors.image_extractor import extract_image
from backend.app.services.ace.extractors.pdf_extractor import extract_pdf
from backend.app.services.ace.extractors.pptx_extractor import extract_pptx
from backend.app.services.ace.extractors.txt_extractor import extract_txt

ALLOWED_EXTENSIONS = {
    ".pdf": "pdf",
    ".ppt": "ppt",
    ".pptx": "pptx",
    ".docx": "docx",
    ".txt": "txt",
    ".png": "image",
    ".jpg": "image",
    ".jpeg": "image",
    ".webp": "image",
    ".gif": "image",
    ".bmp": "image",
    ".tiff": "image",
}


def get_file_category(filename: str) -> str:
    ext = Path(filename).suffix.lower()
    category = ALLOWED_EXTENSIONS.get(ext)
    if not category:
        raise ExtractionError(
            f"Unsupported file extension '{ext}'. Allowed: {', '.join(sorted(ALLOWED_EXTENSIONS))}"
        )
    return category


def extract_document(
    filename: str,
    file_bytes: bytes,
    enable_ocr: bool = True,
    enable_vision_fallback: bool = True,
) -> ExtractionResult:
    category = get_file_category(filename)
    if category == "pdf":
        segments: List[ExtractedSegment] = extract_pdf(file_bytes, filename=filename, enable_ocr=enable_ocr, enable_vision_fallback=enable_vision_fallback)
    elif category == "pptx":
        segments = extract_pptx(file_bytes, filename=filename, is_legacy_ppt=False)
    elif category == "ppt":
        segments = extract_pptx(file_bytes, filename=filename, is_legacy_ppt=True)
    elif category == "docx":
        segments = extract_docx(file_bytes, filename=filename)
    elif category == "txt":
        segments = extract_txt(file_bytes, filename=filename)
    elif category == "image":
        segments = extract_image(file_bytes, filename=filename, enable_vision_fallback=enable_vision_fallback)
    else:
        raise ExtractionError(f"No extractor registered for category '{category}'.")

    empty_pages = [s.page_number for s in segments if s.status == "empty" and s.page_number is not None]
    empty_slides = [s.slide_number for s in segments if s.status == "empty" and s.slide_number is not None]
    warnings = [s.warning for s in segments if s.warning]
    extracted_count = sum(1 for s in segments if s.status == "extracted" and s.text.strip())

    if extracted_count == 0:
        extraction_status = "failed"
    elif empty_pages or empty_slides:
        extraction_status = "partial"
    else:
        extraction_status = "completed"

    return ExtractionResult(
        source_filename=filename,
        source_type=category,
        extraction_status=extraction_status,
        segments=segments,
        empty_pages=empty_pages,
        empty_slides=empty_slides,
        warnings=warnings,
    )
