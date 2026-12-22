"""Google Gemini API client wrapper for ACE pipeline using UniPilot settings."""

import json
import logging
import random
import time
from functools import lru_cache
from typing import Any, List, Optional, Tuple, Type, TypeVar

from google import genai
from google.genai import errors as genai_errors
from google.genai import types
from pydantic import BaseModel

from backend.app.core.config import settings

logger = logging.getLogger("unipilot.ace.gemini")

T = TypeVar("T", bound=BaseModel)

BACKOFF_SCHEDULE_SECONDS = [1.5, 3.0, 6.0, 12.0]
DEFAULT_FALLBACK_MODELS: List[str] = [
    "gemini-2.5-flash",
    "gemini-2.5-flash-lite",
    "gemini-2.0-flash",
]


class GeminiConfigError(RuntimeError):
    """Raised when GEMINI_API_KEY is not configured."""


@lru_cache
def get_gemini_client() -> genai.Client:
    if not settings.GEMINI_API_KEY:
        raise GeminiConfigError("GEMINI_API_KEY must be set in .env")
    return genai.Client(api_key=settings.GEMINI_API_KEY)


def _candidate_models(preferred: Optional[str] = None) -> List[str]:
    candidates: List[str] = []
    for m in (
        preferred,
        settings.GEMINI_MODEL.removeprefix("models/") if settings.GEMINI_MODEL else None,
        *DEFAULT_FALLBACK_MODELS,
    ):
        if m and m not in candidates:
            candidates.append(m)
    return candidates


def _status_code_of(exc: Exception) -> Optional[int]:
    code = getattr(exc, "code", None)
    if isinstance(code, int):
        return code
    return getattr(exc, "status_code", None)


def _is_permanent_client_error(exc: Exception) -> bool:
    return _status_code_of(exc) in (400, 401, 403)


def _is_retryable_error(exc: Exception) -> bool:
    if _is_permanent_client_error(exc):
        return False
    code = _status_code_of(exc)
    if code in (429, 500, 502, 503, 504):
        return True
    msg = str(exc).lower()
    return any(tok in msg for tok in ("503", "429", "unavailable", "rate limit", "high demand", "overloaded"))


def _compute_wait_seconds(attempt: int) -> float:
    base = BACKOFF_SCHEDULE_SECONDS[min(attempt, len(BACKOFF_SCHEDULE_SECONDS) - 1)]
    return base + random.uniform(0.0, 0.8)


def _generate_with_retry(
    contents: object,
    config: types.GenerateContentConfig,
    parse_fn,
    model: Optional[str] = None,
) -> Tuple[Any, str]:
    client = get_gemini_client()
    max_retries = 3
    candidates = _candidate_models(model)
    last_error: Optional[Exception] = None

    for candidate in candidates:
        for attempt in range(max_retries):
            try:
                response = client.models.generate_content(
                    model=candidate,
                    contents=contents,
                    config=config,
                )
                result = parse_fn(response)
                return result, candidate
            except genai_errors.ClientError as exc:
                last_error = exc
                if _is_permanent_client_error(exc):
                    raise
                if _status_code_of(exc) == 404:
                    break
                if _is_retryable_error(exc) and attempt < max_retries - 1:
                    time.sleep(_compute_wait_seconds(attempt))
                    continue
                if _is_retryable_error(exc):
                    break
                raise
            except genai_errors.ServerError as exc:
                last_error = exc
                if attempt < max_retries - 1:
                    time.sleep(_compute_wait_seconds(attempt))
                    continue
                break
            except Exception as exc:
                last_error = exc
                if _is_retryable_error(exc) and attempt < max_retries - 1:
                    time.sleep(_compute_wait_seconds(attempt))
                    continue
                raise

    if last_error:
        raise last_error
    raise RuntimeError("All candidate Gemini models failed.")


def generate_structured_json(
    prompt: str,
    response_schema: Type[T],
    system_instruction: Optional[str] = None,
    model: Optional[str] = None,
    temperature: float = 0.2,
) -> Tuple[T, str]:
    config = types.GenerateContentConfig(
        response_mime_type="application/json",
        response_schema=response_schema,
        temperature=temperature,
        system_instruction=system_instruction,
    )

    def _parse(response) -> T:
        if getattr(response, "parsed", None) is not None:
            return response.parsed
        raw_text = response.text or "{}"
        return response_schema.model_validate(json.loads(raw_text))

    return _generate_with_retry(contents=prompt, config=config, parse_fn=_parse, model=model)


def generate_text(
    prompt: str,
    system_instruction: Optional[str] = None,
    model: Optional[str] = None,
    temperature: float = 0.3,
) -> Tuple[str, str]:
    config = types.GenerateContentConfig(
        temperature=temperature,
        system_instruction=system_instruction,
    )

    def _parse(response) -> str:
        return (response.text or "").strip()

    return _generate_with_retry(contents=prompt, config=config, parse_fn=_parse, model=model)


def generate_vision_json(
    prompt: str,
    image_bytes: bytes,
    mime_type: str,
    response_schema: Type[T],
    system_instruction: Optional[str] = None,
    model: Optional[str] = None,
    temperature: float = 0.2,
) -> Tuple[T, str]:
    config = types.GenerateContentConfig(
        response_mime_type="application/json",
        response_schema=response_schema,
        temperature=temperature,
        system_instruction=system_instruction,
    )
    parts = [
        types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
        prompt,
    ]

    def _parse(response) -> T:
        if getattr(response, "parsed", None) is not None:
            return response.parsed
        raw_text = response.text or "{}"
        return response_schema.model_validate(json.loads(raw_text))

    return _generate_with_retry(contents=parts, config=config, parse_fn=_parse, model=model)


def extract_text_with_gemini_vision(
    image_bytes: bytes,
    mime_type: str = "image/png",
    model: Optional[str] = None,
) -> str:
    config = types.GenerateContentConfig(temperature=0.1)
    parts = [
        types.Part.from_bytes(data=image_bytes, mime_type=mime_type),
        "Extract all readable text, headings, equations, labels, and diagram annotations from this image accurately. Return clean plain text/markdown only.",
    ]

    def _parse(response) -> str:
        return (response.text or "").strip()

    text, _ = _generate_with_retry(contents=parts, config=config, parse_fn=_parse, model=model)
    return text
