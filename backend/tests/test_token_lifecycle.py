"""Renewal rotation, reuse detection, absolute deadline, and the race (US2)."""

import hashlib
import threading
from datetime import UTC, datetime, timedelta

import pytest
from django.db import connections
from django.utils import timezone
from rest_framework.response import Response
from rest_framework.test import APIClient

from apps.identity import services as identity_services
from apps.identity.models import RefreshToken, TokenFamily, User

PASSWORD = "test-password-123"
LOGIN = "/api/auth/login/"
REFRESH = "/api/auth/refresh/"
ME = "/api/auth/me/"
TOKEN_FIELDS = {"access_token", "refresh_token", "token_type", "expires_in"}
GENERIC_401 = {"detail": "Invalid refresh token."}

pytestmark = pytest.mark.django_db


@pytest.fixture
def user(make_store):
    store = make_store(name="Downtown")
    return User.objects.create_user(
        email="ana@example.com",
        password=PASSWORD,
        role=User.Role.MANAGER,
        store_ids=[store.pk],
    )


def _family_for(user: User) -> TokenFamily | None:
    return TokenFamily.objects.filter(user=user).order_by("-created_at").first()


def _assert_generic_401(response: Response) -> None:
    assert response.status_code == 401
    assert response.json() == GENERIC_401


def test_valid_renewal_rotates_and_spends_the_presented_token(
    api_client, user, sign_in, renew, use_token
):
    login = sign_in("ana@example.com", PASSWORD)
    first_refresh = login.data["refresh_token"]
    family = _family_for(user)

    renewed = renew(first_refresh)

    assert renewed.status_code == 200
    assert set(renewed.data) == TOKEN_FIELDS
    assert renewed.data["token_type"] == "Bearer"
    assert renewed.data["expires_in"] == 900
    assert renewed.data["refresh_token"] != first_refresh
    issued = use_token(renewed.data["access_token"])
    assert issued.get(ME).status_code == 200

    first_hash = hashlib.sha256(first_refresh.encode("utf-8")).hexdigest()
    spent = RefreshToken.objects.get(token_hash=first_hash)
    assert spent.spent_at is not None
    assert spent.family_id == family.pk

    newest_hash = hashlib.sha256(
        renewed.data["refresh_token"].encode("utf-8")
    ).hexdigest()
    newest = RefreshToken.objects.get(token_hash=newest_hash)
    assert newest.family_id == family.pk
    assert newest.expires_at == family.expires_at


def family_revoked(user: User) -> bool:
    family = _family_for(user)
    family.refresh_from_db()
    return family.revoked_at is not None


def test_reuse_revokes_the_whole_family(api_client, user, sign_in, renew, use_token):
    login = sign_in("ana@example.com", PASSWORD)
    first_refresh = login.data["refresh_token"]
    renewed = renew(first_refresh)
    second_refresh = renewed.data["refresh_token"]

    _assert_generic_401(renew(first_refresh))
    assert use_token(renewed.data["access_token"]).get(ME).status_code == 401
    _assert_generic_401(renew(second_refresh))
    assert family_revoked(user) is True


@pytest.mark.parametrize("offset_seconds", [0, 1])
def test_renewal_at_or_after_the_deadline_is_refused(
    api_client, user, sign_in, renew, offset_seconds
):
    login = sign_in("ana@example.com", PASSWORD)
    family = _family_for(user)
    deadline = timezone.now() - timedelta(seconds=offset_seconds)
    TokenFamily.objects.filter(pk=family.pk).update(expires_at=deadline)
    RefreshToken.objects.filter(family=family).update(expires_at=deadline)

    _assert_generic_401(renew(login.data["refresh_token"]))
    assert family_revoked(user) is False


def test_rotation_does_not_extend_the_family_deadline(api_client, user, sign_in, renew):
    login = sign_in("ana@example.com", PASSWORD)
    family = _family_for(user)
    deadline = (datetime.now(UTC) + timedelta(days=3)).replace(microsecond=0)
    TokenFamily.objects.filter(pk=family.pk).update(expires_at=deadline)
    RefreshToken.objects.filter(family=family).update(expires_at=deadline)

    assert renew(login.data["refresh_token"]).status_code == 200

    family.refresh_from_db()
    assert family.expires_at == deadline
    newest = RefreshToken.objects.filter(family=family).order_by("-created_at").first()
    assert newest.expires_at == deadline


def test_missing_refresh_token_is_a_400(api_client):
    response = api_client.post(REFRESH, {}, format="json")

    assert response.status_code == 400
    assert "refresh_token" in response.data


def test_unknown_token_is_a_generic_401(api_client):
    _assert_generic_401(
        api_client.post(REFRESH, {"refresh_token": "unknown-token"}, format="json")
    )


def test_spent_token_is_a_generic_401(api_client, user, sign_in, renew):
    login = sign_in("ana@example.com", PASSWORD)
    renew(login.data["refresh_token"])

    _assert_generic_401(renew(login.data["refresh_token"]))


def test_revoked_token_is_a_generic_401(api_client, user, sign_in, renew):
    login = sign_in("ana@example.com", PASSWORD)
    identity_services.revoke_token_family(login.data["refresh_token"])

    _assert_generic_401(renew(login.data["refresh_token"]))


def test_expired_token_is_a_generic_401(api_client, user, sign_in, renew):
    login = sign_in("ana@example.com", PASSWORD)
    family = _family_for(user)
    past = timezone.now() - timedelta(seconds=1)
    TokenFamily.objects.filter(pk=family.pk).update(expires_at=past)

    _assert_generic_401(renew(login.data["refresh_token"]))


def test_deactivated_account_token_is_a_generic_401(api_client, user, sign_in, renew):
    login = sign_in("ana@example.com", PASSWORD)
    User.objects.filter(pk=user.pk).update(is_active=False)

    _assert_generic_401(renew(login.data["refresh_token"]))


@pytest.mark.django_db(transaction=True)
def test_two_simultaneous_renewals_revoke_the_family(
    api_client, user, sign_in, record_tokens, use_token
):
    login = sign_in("ana@example.com", PASSWORD)
    refresh_token = login.data["refresh_token"]
    barrier = threading.Barrier(2)
    results = []
    lock = threading.Lock()

    def worker() -> None:
        client = APIClient()
        try:
            barrier.wait(timeout=10)
            response = client.post(
                REFRESH, {"refresh_token": refresh_token}, format="json"
            )
            with lock:
                results.append(response)
        finally:
            connections.close_all()

    threads = [threading.Thread(target=worker) for _ in range(2)]
    for thread in threads:
        thread.start()
    for thread in threads:
        thread.join(timeout=30)

    assert len(results) == 2
    assert sorted(response.status_code for response in results) == [200, 401]
    success = next(response for response in results if response.status_code == 200)
    record_tokens(success.data["access_token"], success.data["refresh_token"])
    assert family_revoked(user) is True
    assert use_token(success.data["access_token"]).get(ME).status_code == 401

    retry = APIClient().post(
        REFRESH, {"refresh_token": success.data["refresh_token"]}, format="json"
    )
    _assert_generic_401(retry)


def test_refusal_bodies_and_paths_never_echo_tokens(api_client, user, sign_in, renew):
    login = sign_in("ana@example.com", PASSWORD)
    first_refresh = login.data["refresh_token"]
    renewed = renew(first_refresh)
    second_refresh = renewed.data["refresh_token"]

    reused = renew(first_refresh)
    unknown = renew("unknown-token-value")
    for response in (reused, unknown):
        _assert_generic_401(response)
        body = response.content.decode()
        assert first_refresh not in body
        assert second_refresh not in body
        path = response.wsgi_request.get_full_path()
        assert first_refresh not in path
        assert second_refresh not in path
