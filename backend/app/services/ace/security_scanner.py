"""Filename, text injection, and upload safety checks."""

import re
from pathlib import Path
from typing import Tuple

SUSPICIOUS_INJECTION_PATTERNS = [
    r"<\s*script\b",
    r"javascript\s*:",
]


def validate_filename_security(filename: str) -> Tuple[bool, str]:
    if not filename or "\x00" in filename:
        return False, "Invalid filename."
    if ".." in filename or "/" in filename or "\\" in filename:
        return False, "Path traversal characters not allowed in filename."
    return True, "OK"


def sanitize_and_check_text_for_injection(text: str) -> Tuple[bool, str]:
    if not text:
        return True, "OK"
    for pat in SUSPICIOUS_INJECTION_PATTERNS:
        if re.search(pat, text, re.IGNORECASE):
            return False, "Potentially unsafe script content detected."
    return True, "OK"


def scan_document_bytes(file_bytes: bytes, filename: str) -> Tuple[bool, str]:
    if not file_bytes:
        return False, "Uploaded file is empty."
    if len(file_bytes) > 50 * 1024 * 1024:
        return False, "File exceeds 50 MB size limit."
    ext = Path(filename).suffix.lower()
    if ext == ".pdf" and not file_bytes.lstrip().startswith(b"%PDF"):
        return False, "File does not have a valid PDF header."
    return True, "SAFE"
