"""Per client IP throttling for sign in and renewal (FR-026, FR-027)."""

from django.core.cache import cache
from django.test import override_settings
from rest_framework.response import Response
from rest_framework.test import APIClient

from apps.identity import services as identity_services
from apps.identity.models import User

PASSWORD = "test-password-123"
LOGIN = "/api/auth/login/"
REFRESH = "/api/auth/refresh/"


def _login(
    api_client: APIClient, password: str = PASSWORD, ip: str = "10.0.0.1"
) -> Response:
    return api_client.post(
        LOGIN,
        {"email": "ana@example.com", "password": password},
        format="json",
        REMOTE_ADDR=ip,
    )


def _renew(api_client: APIClient, refresh_token: str, ip: str = "10.0.0.1") -> Response:
    return api_client.post(
        REFRESH,
        {"refresh_token": refresh_token},
        format="json",
        REMOTE_ADDR=ip,
    )


def _pairs(user: User, count: int) -> list[str]:
    return [
        identity_services.issue_token_pair(user)["refresh_token"] for _ in range(count)
    ]


def test_over_limit_sign_in_answers_429_without_account_data(api_client, make_user):
    make_user(email="ana@example.com", password=PASSWORD)

    with override_settings(AUTH_LOGIN_THROTTLE_RATE="2/min"):
        assert _login(api_client, password="wrong-password").status_code == 401
        assert _login(api_client, password="wrong-password").status_code == 401
        blocked = _login(api_client)

    assert blocked.status_code == 429
    assert "access_token" not in blocked.data
    assert "refresh_token" not in blocked.data
    assert "email" not in blocked.data
    assert "store_ids" not in blocked.data


def test_a_second_client_ip_is_not_affected_by_sign_in_throttling(
    api_client, make_user
):
    make_user(email="ana@example.com", password=PASSWORD)

    with override_settings(AUTH_LOGIN_THROTTLE_RATE="1/min"):
        assert _login(api_client, ip="10.0.0.1").status_code == 200
        assert _login(api_client, ip="10.0.0.1").status_code == 429
        assert _login(api_client, ip="10.0.0.2").status_code == 200


def test_changing_the_sign_in_rate_setting_changes_the_cutoff(api_client, make_user):
    make_user(email="ana@example.com", password=PASSWORD)

    with override_settings(AUTH_LOGIN_THROTTLE_RATE="1/min"):
        assert _login(api_client).status_code == 200
    cache.clear()
    with override_settings(AUTH_LOGIN_THROTTLE_RATE="5/min"):
        for _ in range(5):
            assert _login(api_client).status_code == 200
        assert _login(api_client).status_code == 429


def test_over_limit_renewal_answers_429_without_a_token(api_client, make_user):
    user = make_user(email="ana@example.com", password=PASSWORD)
    tokens = _pairs(user, 3)

    with override_settings(AUTH_REFRESH_THROTTLE_RATE="2/min"):
        assert _renew(api_client, tokens[0]).status_code == 200
        assert _renew(api_client, tokens[1]).status_code == 200
        blocked = _renew(api_client, tokens[2])

    assert blocked.status_code == 429
    assert "access_token" not in blocked.data
    assert "refresh_token" not in blocked.data


def test_a_second_client_ip_is_not_affected_by_renewal_throttling(
    api_client, make_user
):
    user = make_user(email="ana@example.com", password=PASSWORD)
    tokens = _pairs(user, 3)

    with override_settings(AUTH_REFRESH_THROTTLE_RATE="1/min"):
        assert _renew(api_client, tokens[0], ip="10.0.0.1").status_code == 200
        assert _renew(api_client, tokens[1], ip="10.0.0.1").status_code == 429
        assert _renew(api_client, tokens[2], ip="10.0.0.2").status_code == 200


def test_changing_the_renewal_rate_setting_changes_the_cutoff(api_client, make_user):
    user = make_user(email="ana@example.com", password=PASSWORD)
    tokens = _pairs(user, 7)

    with override_settings(AUTH_REFRESH_THROTTLE_RATE="1/min"):
        assert _renew(api_client, tokens[0]).status_code == 200
    cache.clear()
    with override_settings(AUTH_REFRESH_THROTTLE_RATE="5/min"):
        for token in tokens[1:6]:
            assert _renew(api_client, token).status_code == 200
        assert _renew(api_client, tokens[6]).status_code == 429
