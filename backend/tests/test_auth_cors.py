"""CORS allowlist behavior for split frontends (FR-017 to FR-023)."""

import pytest
from django.test import override_settings
from rest_framework.response import Response
from rest_framework.test import APIClient

ORIGIN = "http://localhost:5173"
SECOND_ORIGIN = "http://localhost:5174"
PROTECTED = "/api/auth/me/"
PUBLIC = "/api/public/products/"

pytestmark = pytest.mark.django_db


def _preflight(
    api_client: APIClient,
    origin: str,
    method: str = "GET",
    headers: str = "authorization",
) -> Response:
    return api_client.options(
        PROTECTED,
        HTTP_ORIGIN=origin,
        HTTP_ACCESS_CONTROL_REQUEST_METHOD=method,
        HTTP_ACCESS_CONTROL_REQUEST_HEADERS=headers,
    )


def test_listed_origin_gets_permission_on_real_request_and_preflight(api_client):
    with override_settings(CORS_ALLOWED_ORIGINS=[ORIGIN]):
        real = api_client.get(PUBLIC, HTTP_ORIGIN=ORIGIN)
        preflight = _preflight(
            api_client, ORIGIN, headers="authorization, content-type"
        )

    assert real.status_code == 200
    assert real.headers.get("access-control-allow-origin") == ORIGIN
    assert preflight.status_code == 200
    assert preflight.headers.get("access-control-allow-origin") == ORIGIN
    allowed_headers = preflight.headers.get("access-control-allow-headers", "").lower()
    assert "authorization" in allowed_headers
    assert "content-type" in allowed_headers
    assert real.headers.get("access-control-allow-credentials") is None
    assert preflight.headers.get("access-control-allow-credentials") is None


def test_preflight_permits_patch(api_client):
    with override_settings(CORS_ALLOWED_ORIGINS=[ORIGIN]):
        response = _preflight(api_client, ORIGIN, method="PATCH")

    assert response.status_code == 200
    assert "PATCH" in response.headers.get("access-control-allow-methods", "")


def test_unlisted_origin_gets_no_permission(api_client):
    with override_settings(CORS_ALLOWED_ORIGINS=[ORIGIN]):
        real = api_client.get(PUBLIC, HTTP_ORIGIN="http://evil.example")
        preflight = _preflight(api_client, "http://evil.example")

    assert real.headers.get("access-control-allow-origin") is None
    assert preflight.headers.get("access-control-allow-origin") is None


def test_no_response_sends_allow_credentials(api_client):
    with override_settings(CORS_ALLOWED_ORIGINS=[ORIGIN]):
        responses = [
            api_client.get(PUBLIC, HTTP_ORIGIN=ORIGIN),
            _preflight(api_client, ORIGIN),
            api_client.get(PROTECTED, HTTP_ORIGIN=ORIGIN),
        ]

    for response in responses:
        assert response.headers.get("access-control-allow-credentials") is None


def test_wildcard_in_the_allowlist_is_ignored(api_client):
    with override_settings(CORS_ALLOWED_ORIGINS=["*"]):
        real = api_client.get(PUBLIC, HTTP_ORIGIN=ORIGIN)
        preflight = _preflight(api_client, ORIGIN)

    assert real.headers.get("access-control-allow-origin") is None
    assert preflight.headers.get("access-control-allow-origin") is None


def test_empty_allowlist_sends_no_allow_origin_header(api_client):
    with override_settings(CORS_ALLOWED_ORIGINS=[]):
        for origin in (ORIGIN, "http://evil.example"):
            response = api_client.get(PUBLIC, HTTP_ORIGIN=origin)
            assert response.headers.get("access-control-allow-origin") is None


@pytest.mark.parametrize(
    "configured",
    [
        f"{ORIGIN}/",
        f"{ORIGIN}/app",
        f"{ORIGIN}?debug=1",
        f"{ORIGIN}#fragment",
    ],
    ids=["trailing-slash", "path", "query", "fragment"],
)
def test_configured_entries_with_path_or_trailing_slash_are_ignored(
    api_client, configured
):
    with override_settings(CORS_ALLOWED_ORIGINS=[configured]):
        real = api_client.get(PUBLIC, HTTP_ORIGIN=ORIGIN)
        preflight = _preflight(api_client, ORIGIN)

    assert real.headers.get("access-control-allow-origin") is None
    assert preflight.headers.get("access-control-allow-origin") is None


def test_request_origin_with_a_path_does_not_match(api_client):
    with override_settings(CORS_ALLOWED_ORIGINS=[ORIGIN]):
        response = api_client.get(PUBLIC, HTTP_ORIGIN=f"{ORIGIN}/page")

    assert response.headers.get("access-control-allow-origin") is None


def test_listed_origin_without_a_token_is_still_unauthorized(api_client):
    with override_settings(CORS_ALLOWED_ORIGINS=[ORIGIN]):
        response = api_client.get(PROTECTED, HTTP_ORIGIN=ORIGIN)

    assert response.status_code == 401
    assert response.headers.get("access-control-allow-origin") == ORIGIN


@pytest.mark.parametrize(
    ("configured", "origin"),
    [
        ("https://localhost:5173", "http://localhost:5173"),
        ("http://localhost:5174", "http://localhost:5173"),
        ("http://127.0.0.1:5173", "http://localhost:5173"),
    ],
    ids=["scheme", "port", "host"],
)
def test_scheme_host_and_port_must_match(api_client, configured, origin):
    with override_settings(CORS_ALLOWED_ORIGINS=[configured]):
        response = api_client.get(PUBLIC, HTTP_ORIGIN=origin)

    assert response.headers.get("access-control-allow-origin") is None


def test_a_second_origin_is_granted_by_settings_alone(api_client):
    with override_settings(CORS_ALLOWED_ORIGINS=[ORIGIN, SECOND_ORIGIN]):
        first = api_client.get(PUBLIC, HTTP_ORIGIN=ORIGIN)
        second = api_client.get(PUBLIC, HTTP_ORIGIN=SECOND_ORIGIN)

    assert first.headers.get("access-control-allow-origin") == ORIGIN
    assert second.headers.get("access-control-allow-origin") == SECOND_ORIGIN


def test_configured_origin_filter_rejects_non_exact_entries():
    from core.settings import exact_origins

    assert exact_origins(
        [
            "*",
            ORIGIN,
            f"{ORIGIN}/",
            f"{ORIGIN}/app",
            f"{ORIGIN}?x=1",
            f"{ORIGIN}#frag",
            "localhost:5173",
            "ftp://localhost:5173",
            SECOND_ORIGIN,
        ]
    ) == [ORIGIN, SECOND_ORIGIN]
