"""Per-client-IP throttles for sign in and renewal (R7, FR-026, FR-027).

Each class reads its rate from a setting on every new instance, so
``override_settings`` changes the cutoff and a deployment can tune the limit
without a code change. The rate is not registered in DRF's default throttle
rates on purpose.
"""

from django.conf import settings
from rest_framework.throttling import SimpleRateThrottle


class _AuthThrottle(SimpleRateThrottle):
    """Key the throttle on the client IP and keep the cache keys apart."""

    def get_cache_key(self, request, view) -> str | None:
        return self.cache_format % {
            "scope": self.scope,
            "ident": self.get_ident(request),
        }


class AuthLoginThrottle(_AuthThrottle):
    scope = "auth_login"

    def get_rate(self) -> str:
        return settings.AUTH_LOGIN_THROTTLE_RATE


class AuthRefreshThrottle(_AuthThrottle):
    scope = "auth_refresh"

    def get_rate(self) -> str:
        return settings.AUTH_REFRESH_THROTTLE_RATE
