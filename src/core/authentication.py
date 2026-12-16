"""DRF transport adapter for bearer access tokens (R4, R9).

The token itself is validated by the identity context. This module only reads
the header, delegates, and raises the 401 challenge.
"""

from django.contrib.auth.base_user import AbstractBaseUser
from rest_framework.authentication import BaseAuthentication, get_authorization_header
from rest_framework.exceptions import AuthenticationFailed
from rest_framework.request import Request

from apps.identity import services as identity_services

INVALID_TOKEN = "Invalid or expired access token."


class BearerAuthentication(BaseAuthentication):
    """Authenticate ``Authorization: Bearer <token>`` against identity."""

    keyword = b"bearer"

    def authenticate(self, request: Request) -> tuple[AbstractBaseUser, str] | None:
        header = get_authorization_header(request).split()
        if not header or header[0].lower() != self.keyword:
            return None
        if len(header) != 2:
            raise AuthenticationFailed(INVALID_TOKEN)
        raw_token = header[1].decode("utf-8", errors="ignore")
        user = identity_services.account_for_access_token(raw_token)
        if user is None:
            raise AuthenticationFailed(INVALID_TOKEN)
        return (user, raw_token)

    def authenticate_header(self, request: Request) -> str:
        return "Bearer"
