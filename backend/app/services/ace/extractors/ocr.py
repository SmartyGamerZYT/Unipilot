"""OCR utilities: optional Tesseract OCR with Gemini Vision fallback."""

import io
import os
import shutil
from typing import Optional, Tuple

from PIL import Image

from backend.app.services.ace.gemini_client import GeminiConfigError, extract_text_with_gemini_vision

MIN_OCR_TEXT_CHARS = 15

COMMON_WINDOWS_TESSERACT_PATHS = (
    r"C:\Program Files\Tesseract-OCR\tesseract.exe",
    r"C:\Program Files (x86)\Tesseract-OCR\tesseract.exe",
)


def run_tesseract_ocr(image_bytes: bytes) -> Tuple[str, Optional[str]]:
    try:
        import pytesseract
    except ImportError:
        return "", "pytesseract is not installed."

    on_path = shutil.which("tesseract")
    if on_path:
        pytesseract.pytesseract.tesseract_cmd = on_path
    else:
        for candidate in COMMON_WINDOWS_TESSERACT_PATHS:
            if os.path.exists(candidate):
                pytesseract.pytesseract.tesseract_cmd = candidate
                break

    try:
        with Image.open(io.BytesIO(image_bytes)) as img:
            if img.mode not in ("RGB", "L"):
                img = img.convert("RGB")
            text = (pytesseract.image_to_string(img) or "").strip()
            return text, None
    except Exception as exc:
        return "", f"Tesseract OCR unavailable: {exc}"


def extract_text_with_ocr(
    image_bytes: bytes,
    mime_type: str = "image/png",
    enable_vision_fallback: bool = True,
    context_label: str = "image",
) -> Tuple[str, str, Optional[str]]:
    tess_text, tess_err = run_tesseract_ocr(image_bytes)
    if len(tess_text) >= MIN_OCR_TEXT_CHARS:
        return tess_text, "tesseract_ocr", None

    warnings = []
    if tess_err:
        warnings.append(tess_err)

    if enable_vision_fallback:
        try:
            vision_text = extract_text_with_gemini_vision(image_bytes=image_bytes, mime_type=mime_type)
            if vision_text:
                return vision_text, "gemini_vision", "; ".join(warnings) if warnings else None
            warnings.append(f"Gemini Vision fallback found no readable text in {context_label}.")
        except GeminiConfigError as exc:
            warnings.append(f"Gemini Vision fallback unavailable: {exc}")
        except Exception as exc:
            warnings.append(f"Gemini Vision fallback failed: {exc}")

    if tess_text:
        return tess_text, "tesseract_ocr", "; ".join(warnings)
    return "", "none", "; ".join(warnings) if warnings else f"No readable text found in {context_label}."
