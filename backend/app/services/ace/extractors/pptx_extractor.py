"""PowerPoint (.pptx) extractor preserving 1-based slide numbers and speaker notes."""

import io
from typing import List
from pptx import Presentation

from backend.app.services.ace.schemas import ExtractedSegment
from backend.app.services.ace.extractors.base import ExtractionError


def extract_pptx(file_bytes: bytes, filename: str, is_legacy_ppt: bool = False) -> List[ExtractedSegment]:
    if is_legacy_ppt:
        raise ExtractionError(f"Legacy .ppt file '{filename}' is not supported; please upload .pptx or .pdf.")
    try:
        prs = Presentation(io.BytesIO(file_bytes))
    except Exception as exc:
        raise ExtractionError(f"Invalid or corrupted presentation '{filename}': {exc}") from exc

    if len(prs.slides) == 0:
        raise ExtractionError(f"Presentation '{filename}' contains 0 slides.")

    segments: List[ExtractedSegment] = []
    for idx, slide in enumerate(prs.slides, start=1):
        parts: List[str] = []
        slide_title = None
        if slide.shapes.title and slide.shapes.title.text:
            slide_title = slide.shapes.title.text.strip()

        for shape in slide.shapes:
            if shape.has_text_frame:
                text = "\n".join(p.text.strip() for p in shape.text_frame.paragraphs if p.text and p.text.strip())
                if text:
                    parts.append(text)
            elif shape.has_table:
                rows_text = [" | ".join(c.text.strip().replace("\n", " ") for c in row.cells) for row in shape.table.rows]
                if rows_text:
                    parts.append("\n".join(rows_text))

        if slide.has_notes_slide and slide.notes_slide.notes_text_frame:
            notes = slide.notes_slide.notes_text_frame.text.strip()
            if notes:
                parts.append(f"[Speaker Notes]\n{notes}")

        combined = "\n\n".join(parts).strip()
        if combined:
            segments.append(
                ExtractedSegment(
                    source_filename=filename,
                    source_type="pptx",
                    slide_number=idx,
                    section_label=slide_title or f"Slide {idx}",
                    extraction_method="python_pptx",
                    status="extracted",
                    text=combined,
                )
            )
        else:
            segments.append(
                ExtractedSegment(
                    source_filename=filename,
                    source_type="pptx",
                    slide_number=idx,
                    section_label=slide_title or f"Slide {idx}",
                    extraction_method="none",
                    status="empty",
                    warning=f"Slide {idx} contains no extractable text.",
                    text="",
                )
            )
    return segments
