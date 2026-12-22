"""DOCX extractor using python-docx."""

import io
from typing import List
from docx import Document

from backend.app.services.ace.schemas import ExtractedSegment
from backend.app.services.ace.extractors.base import ExtractionError


def extract_docx(file_bytes: bytes, filename: str = "document.docx") -> List[ExtractedSegment]:
    if not file_bytes:
        raise ExtractionError(f"DOCX file '{filename}' is empty.")
    try:
        doc = Document(io.BytesIO(file_bytes))
    except Exception as exc:
        raise ExtractionError(f"Invalid or corrupted DOCX file '{filename}': {exc}") from exc

    segments: List[ExtractedSegment] = []
    current_heading = "Introduction"
    current_lines: List[str] = []
    section_index = 1

    def flush_section() -> None:
        nonlocal section_index
        body = "\n".join(current_lines).strip()
        if body:
            segments.append(
                ExtractedSegment(
                    source_filename=filename,
                    source_type="docx",
                    page_number=section_index,
                    section_label=current_heading,
                    extraction_method="python_docx",
                    status="extracted",
                    text=body,
                )
            )
            section_index += 1
        current_lines.clear()

    for para in doc.paragraphs:
        text = para.text.strip()
        if not text:
            continue
        style_name = (para.style.name if para.style else "") or ""
        if style_name.startswith("Heading"):
            flush_section()
            current_heading = text
            current_lines.append(f"## {text}")
        else:
            current_lines.append(text)

    for table in doc.tables:
        table_lines = [" | ".join(c.text.strip().replace("\n", " ") for c in row.cells) for row in table.rows]
        if table_lines:
            current_lines.append("\n".join(table_lines))

    flush_section()
    if not segments:
        return [
            ExtractedSegment(
                source_filename=filename,
                source_type="docx",
                page_number=1,
                section_label="Document",
                extraction_method="none",
                status="empty",
                warning=f"No readable paragraphs found in '{filename}'.",
                text="",
            )
        ]
    return segments
