import time
from collections import defaultdict, deque
from typing import Deque, Dict

from fastapi import HTTPException, Request, status

from .config import get_settings

_REQUEST_WINDOWS: Dict[str, Deque[float]] = defaultdict(deque)


def rate_limit_dependency(request: Request) -> None:
    """Sliding-window per-IP rate limiter for analysis and submission endpoints."""
    limit = max(1, get_settings().rate_limit_per_min)
    client_ip = request.client.host if request.client else "unknown"
    now = time.monotonic()
    window = _REQUEST_WINDOWS[client_ip]

    while window and (now - window[0]) > 60.0:
        window.popleft()

    if len(window) >= limit:
        raise HTTPException(
            status_code=status.HTTP_429_TOO_MANY_REQUESTS,
            detail=f"Rate limit exceeded ({limit} requests per minute). Please wait before retrying.",
        )
    window.append(now)
