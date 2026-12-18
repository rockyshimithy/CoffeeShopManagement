"""Exact origin CORS middleware (R8, FR-023).

django-cors-headers compares only scheme and netloc when matching a request
origin, so a configured or sent value with a trailing slash or path can still
match. This subclass compares the full Origin header string against the
validated allowlist.
"""

from urllib.parse import SplitResult

from corsheaders.conf import conf
from corsheaders.middleware import CorsMiddleware


class ExactOriginCorsMiddleware(CorsMiddleware):
    """Match the exact Origin header string against the allowlist."""

    def origin_found_in_white_lists(self, origin: str, url: SplitResult) -> bool:
        return origin in conf.CORS_ALLOWED_ORIGINS
