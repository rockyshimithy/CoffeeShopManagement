"""Bearer auth, sign out, admin session boundary, and the public shop boundary."""

import ast
import hashlib
import pathlib
import re
from collections.abc import Callable
from datetime import UTC, datetime, timedelta
from importlib import import_module

import pytest
from django.conf import settings
from django.test import Client
from django.urls import URLPattern, reverse

from apps.identity import services as identity_services
from apps.identity.models import RefreshToken, TokenFamily, User

PASSWORD = "test-password-123"
LOGIN = "/api/auth/login/"
LOGOUT = "/api/auth/logout/"
REFRESH = "/api/auth/refresh/"
ME = "/api/auth/me/"

PROFILE_FIELDS = {
    "id",
    "email",
    "role",
    "store_ids",
    "is_active",
    "first_name",
    "last_name",
    "date_joined",
}
TOKEN_FIELDS = {"access_token", "refresh_token", "token_type", "expires_in"}
CORE_DIR = pathlib.Path(__file__).resolve().parents[1] / "src" / "core"


@pytest.fixture
def user(make_store):
    store = make_store(name="Downtown")
    return User.objects.create_user(
        email="ana@example.com",
        password=PASSWORD,
        role=User.Role.MANAGER,
        store_ids=[store.pk],
        first_name="Ana",
    )


def _advance_signing_clock(monkeypatch: pytest.MonkeyPatch, seconds: int) -> None:
    """Move the clock Django signing reads so a token ages past its lifetime."""
    from django.core import signing

    future = signing.time.time() + seconds
    monkeypatch.setattr(signing.time, "time", lambda: future)


# Sign in and bearer authentication (US1)


def test_login_returns_profile_and_tokens_without_a_session(
    api_client, user, record_tokens
):
    response = api_client.post(
        LOGIN, {"email": "ana@example.com", "password": PASSWORD}, format="json"
    )

    assert response.status_code == 200
    body = response.data
    assert set(body) == PROFILE_FIELDS | TOKEN_FIELDS
    assert body["email"] == "ana@example.com"
    assert body["role"] == User.Role.MANAGER
    assert body["store_ids"] == [str(user.store_ids[0])]
    assert body["is_active"] is True
    assert body["first_name"] == "Ana"
    assert body["token_type"] == "Bearer"
    assert body["expires_in"] == settings.TOKEN_ACCESS_LIFETIME_SECONDS
    assert body["access_token"] and body["refresh_token"]
    assert body["access_token"] != body["refresh_token"]
    assert "password" not in body
    assert "sessionid" not in response.cookies
    record_tokens(body["access_token"], body["refresh_token"])


def test_login_is_case_insensitive_on_email(api_client, user):
    response = api_client.post(
        LOGIN, {"email": "  ANA@Example.com ", "password": PASSWORD}, format="json"
    )

    assert response.status_code == 200


@pytest.mark.parametrize(
    "payload",
    [
        {"email": "ana@example.com", "password": "wrong-password"},
        {"email": "nobody@example.com", "password": PASSWORD},
    ],
    ids=["wrong-password", "unknown-email"],
)
def test_bad_credentials_answer_identically(api_client, user, payload):
    response = api_client.post(LOGIN, payload, format="json")

    assert response.status_code == 401
    assert response.data == {"detail": "Invalid email or password."}


def test_deactivated_user_cannot_sign_in(api_client, make_user):
    make_user(email="gone@example.com", password=PASSWORD, is_active=False)

    response = api_client.post(
        LOGIN, {"email": "gone@example.com", "password": PASSWORD}, format="json"
    )

    assert response.status_code == 401
    assert response.data == {"detail": "Invalid email or password."}


def test_missing_field_is_a_400(api_client, user):
    response = api_client.post(LOGIN, {"email": "ana@example.com"}, format="json")

    assert response.status_code == 400
    assert "password" in response.data


def test_me_returns_the_caller(api_client, as_user, user):
    as_user(user)

    response = api_client.get(ME)

    assert response.status_code == 200
    assert response.data["email"] == "ana@example.com"
    assert response.data["role"] == User.Role.MANAGER
    assert response.data["store_ids"] == [str(user.store_ids[0])]
    assert response.data["is_active"] is True
    assert response.data["first_name"] == "Ana"
    assert "password" not in response.data
    assert set(response.data) == PROFILE_FIELDS


def test_me_requires_a_token(api_client):
    assert api_client.get(ME).status_code == 401


@pytest.mark.parametrize(
    "header",
    [
        "Bearer",
        "Bearer not-a-real-token",
        "Bearer tampered.payload.value",
        "Basic dXNlcjpwYXNz",
    ],
    ids=["missing-token", "garbage", "tampered", "wrong-scheme"],
)
def test_malformed_or_invalid_token_is_refused(api_client, user, header):
    api_client.credentials(HTTP_AUTHORIZATION=header)

    assert api_client.get(ME).status_code == 401


def test_expired_access_token_is_refused(api_client, user, monkeypatch, record_tokens):
    pair = identity_services.issue_token_pair(user)
    record_tokens(pair["access_token"], pair["refresh_token"])
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {pair['access_token']}")

    _advance_signing_clock(monkeypatch, settings.TOKEN_ACCESS_LIFETIME_SECONDS + 1)

    assert api_client.get(ME).status_code == 401


def test_access_token_at_exactly_the_lifetime_is_refused(
    api_client, user, monkeypatch, record_tokens
):
    from django.core import signing

    issued_at = 1_800_000_000.0
    monkeypatch.setattr(signing.time, "time", lambda: issued_at)
    pair = identity_services.issue_token_pair(user)
    record_tokens(pair["access_token"], pair["refresh_token"])
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {pair['access_token']}")

    deadline = issued_at + settings.TOKEN_ACCESS_LIFETIME_SECONDS
    monkeypatch.setattr(signing.time, "time", lambda: deadline)

    assert api_client.get(ME).status_code == 401


def test_deactivated_account_is_refused_on_the_next_request(as_user, user, api_client):
    as_user(user)

    User.objects.filter(pk=user.pk).update(is_active=False)

    assert api_client.get(ME).status_code == 401


def test_role_and_store_changes_apply_on_the_next_request(
    api_client, as_user, user, make_store
):
    as_user(user)
    other = make_store(name="Uptown")

    User.objects.filter(pk=user.pk).update(role=User.Role.ADMIN, store_ids=[other.pk])

    response = api_client.get(ME)
    assert response.status_code == 200
    assert response.data["role"] == User.Role.ADMIN
    assert response.data["store_ids"] == [str(other.pk)]


@pytest.mark.parametrize("field", ["role", "store_ids", "is_active"])
def test_me_refuses_read_only_fields(api_client, as_user, user, field):
    as_user(user)
    original = getattr(user, field)
    payload = {
        "role": "ADMIN",
        "store_ids": [],
        "is_active": False,
    }[field]

    response = api_client.patch(ME, {field: payload}, format="json")

    assert response.status_code == 400
    assert field in response.data
    user.refresh_from_db()
    assert getattr(user, field) == original


def test_me_updates_the_writable_fields(api_client, as_user, user):
    as_user(user)

    response = api_client.patch(
        ME,
        {"first_name": "Ana Maria", "password": "a-brand-new-password"},
        format="json",
    )

    assert response.status_code == 200
    assert response.data["first_name"] == "Ana Maria"
    assert set(response.data) == PROFILE_FIELDS | TOKEN_FIELDS
    user.refresh_from_db()
    assert user.check_password("a-brand-new-password")


def test_profile_update_without_password_returns_no_tokens(api_client, as_user, user):
    as_user(user)

    response = api_client.patch(ME, {"first_name": "Ana Maria"}, format="json")

    assert response.status_code == 200
    assert set(response.data) == PROFILE_FIELDS


def test_me_refuses_a_weak_password(api_client, as_user, user):
    """FR-005: the profile update applies the same validators as creation."""
    as_user(user)

    response = api_client.patch(ME, {"password": "12345678"}, format="json")

    assert response.status_code == 400
    assert "password" in response.data
    user.refresh_from_db()
    assert user.check_password(PASSWORD)


def test_self_password_change_returns_a_fresh_pair_and_cuts_off_old_tokens(
    api_client, user, sign_in, renew, record_tokens
):
    login = sign_in("ana@example.com", PASSWORD)
    old_access = login.data["access_token"]
    old_refresh = login.data["refresh_token"]
    old_family = TokenFamily.objects.filter(user=user).order_by("-created_at").first()
    TokenFamily.objects.filter(pk=old_family.pk).update(
        expires_at=datetime.now(UTC) + timedelta(days=1)
    )

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {old_access}")
    before = datetime.now(UTC)
    changed = api_client.patch(
        ME, {"password": "a-brand-new-password-456"}, format="json"
    )
    after = datetime.now(UTC)

    assert changed.status_code == 200
    assert set(changed.data) == PROFILE_FIELDS | TOKEN_FIELDS
    assert changed.data["token_type"] == "Bearer"
    assert changed.data["expires_in"] == settings.TOKEN_ACCESS_LIFETIME_SECONDS
    new_access = changed.data["access_token"]
    new_refresh = changed.data["refresh_token"]
    record_tokens(new_access, new_refresh)

    old_family.refresh_from_db()
    assert old_family.revoked_at is not None
    new_family = (
        TokenFamily.objects.filter(user=user, revoked_at__isnull=True)
        .order_by("-created_at")
        .first()
    )
    assert new_family is not None
    window_start = (
        before
        - timedelta(seconds=1)
        + timedelta(seconds=settings.TOKEN_REFRESH_LIFETIME_SECONDS)
    )
    window_end = after + timedelta(seconds=settings.TOKEN_REFRESH_LIFETIME_SECONDS + 1)
    assert window_start <= new_family.expires_at <= window_end
    assert new_family.expires_at > old_family.expires_at

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {new_access}")
    assert api_client.get(ME).status_code == 200
    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {old_access}")
    assert api_client.get(ME).status_code == 401
    assert renew(old_refresh).status_code == 401

    renewed = renew(new_refresh)
    assert renewed.status_code == 200
    newest_hash = hashlib.sha256(
        renewed.data["refresh_token"].encode("utf-8")
    ).hexdigest()
    newest = RefreshToken.objects.get(token_hash=newest_hash)
    assert newest.family_id == new_family.pk
    assert newest.expires_at == new_family.expires_at


def test_admin_password_change_cuts_off_target_without_returning_tokens(
    api_client, make_user, as_user, use_token, renew, record_tokens
):
    admin = make_user(role=User.Role.ADMIN, email="owner@example.com")
    target = make_user(role=User.Role.BARISTA, email="barista@example.com")
    pair = identity_services.issue_token_pair(target)
    record_tokens(pair["access_token"], pair["refresh_token"])
    target_client = use_token(pair["access_token"])
    as_user(admin)

    response = api_client.patch(
        f"/api/accounts/{target.pk}/",
        {"password": "another-password-999"},
        format="json",
    )

    assert response.status_code == 200
    assert set(response.data) == PROFILE_FIELDS
    assert TOKEN_FIELDS.isdisjoint(response.data)
    target.refresh_from_db()
    assert target.check_password("another-password-999")
    assert target.token_version == 1
    assert target_client.get(ME).status_code == 401
    assert renew(pair["refresh_token"]).status_code == 401


def test_reactivating_an_account_does_not_restore_old_tokens(
    api_client, make_user, as_user, use_token, renew, record_tokens
):
    admin = make_user(role=User.Role.ADMIN, email="owner@example.com")
    target = make_user(role=User.Role.BARISTA, email="barista@example.com")
    pair = identity_services.issue_token_pair(target)
    record_tokens(pair["access_token"], pair["refresh_token"])
    old_client = use_token(pair["access_token"])
    as_user(admin)

    deactivate = api_client.patch(
        f"/api/accounts/{target.pk}/", {"is_active": False}, format="json"
    )
    assert deactivate.status_code == 200
    reactivate = api_client.patch(
        f"/api/accounts/{target.pk}/", {"is_active": True}, format="json"
    )
    assert reactivate.status_code == 200

    assert old_client.get(ME).status_code == 401
    assert renew(pair["refresh_token"]).status_code == 401


def test_responses_never_echo_tokens(api_client, user, sign_in, renew):
    login = sign_in("ana@example.com", PASSWORD)
    first_access = login.data["access_token"]
    first_refresh = login.data["refresh_token"]
    seen = [first_access, first_refresh]
    assert first_access in login.content.decode()
    assert first_refresh in login.content.decode()

    renewed = renew(first_refresh)
    second_access = renewed.data["access_token"]
    second_refresh = renewed.data["refresh_token"]
    seen.extend([second_access, second_refresh])
    assert second_access in renewed.content.decode()
    assert second_refresh in renewed.content.decode()
    assert first_refresh not in renewed.content.decode()

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {second_access}")
    me = api_client.get(ME)
    assert me.status_code == 200
    assert not any(token in me.content.decode() for token in seen)

    reused = renew(first_refresh)
    assert reused.status_code == 401
    assert not any(token in reused.content.decode() for token in seen)

    unknown = renew("unknown-token-value")
    assert unknown.status_code == 401
    assert not any(token in unknown.content.decode() for token in seen)

    for response in (login, renewed, me, reused, unknown):
        path = response.wsgi_request.get_full_path()
        assert not any(token in path for token in seen)


# Sign out (US3)


def test_sign_out_revokes_the_whole_family(api_client, user, sign_in, renew):
    login = sign_in("ana@example.com", PASSWORD)
    first_refresh = login.data["refresh_token"]
    renewed = renew(first_refresh)
    newest_refresh = renewed.data["refresh_token"]

    response = api_client.post(LOGOUT, {"refresh_token": first_refresh}, format="json")

    assert response.status_code == 204
    assert renew(newest_refresh).status_code == 401
    assert renew(first_refresh).status_code == 401


def test_sign_out_is_idempotent_and_unknown_tokens_answer_204(
    api_client, user, sign_in
):
    login = sign_in("ana@example.com", PASSWORD)
    refresh = login.data["refresh_token"]

    assert (
        api_client.post(LOGOUT, {"refresh_token": refresh}, format="json").status_code
        == 204
    )
    assert (
        api_client.post(LOGOUT, {"refresh_token": refresh}, format="json").status_code
        == 204
    )
    assert (
        api_client.post(
            LOGOUT, {"refresh_token": "unknown-token"}, format="json"
        ).status_code
        == 204
    )


def test_sign_out_missing_refresh_token_is_a_400(api_client):
    response = api_client.post(LOGOUT, {}, format="json")

    assert response.status_code == 400
    assert "refresh_token" in response.data


def test_sign_out_leaves_other_sign_ins_alone(api_client, user, sign_in, renew):
    first = sign_in("ana@example.com", PASSWORD).data["refresh_token"]
    second = sign_in("ana@example.com", PASSWORD).data["refresh_token"]

    assert (
        api_client.post(LOGOUT, {"refresh_token": first}, format="json").status_code
        == 204
    )

    assert renew(first).status_code == 401
    assert renew(second).status_code == 200


def test_sign_out_leaves_the_access_token_to_expire_on_its_short_lifetime(
    api_client, user, sign_in, monkeypatch
):
    login = sign_in("ana@example.com", PASSWORD)
    access = login.data["access_token"]
    refresh = login.data["refresh_token"]

    assert (
        api_client.post(LOGOUT, {"refresh_token": refresh}, format="json").status_code
        == 204
    )

    api_client.credentials(HTTP_AUTHORIZATION=f"Bearer {access}")
    assert api_client.get(ME).status_code == 200

    _advance_signing_clock(monkeypatch, settings.TOKEN_ACCESS_LIFETIME_SECONDS + 1)
    assert api_client.get(ME).status_code == 401


# Django admin sessions and the public shop boundary (US5)

PROTECTED_URL_MODULES = (
    "apps.identity.urls",
    "apps.stores.urls",
    "apps.catalog.urls",
    "apps.workforce.urls",
    "apps.inventory.urls",
    "apps.commerce.urls",
)
EXCLUDED_AUTH_NAMES = {"login", "logout", "refresh"}


def _protected_paths() -> list[str]:
    paths = []
    for module_path in PROTECTED_URL_MODULES:
        module = import_module(module_path)
        for pattern in module.urlpatterns:
            if not isinstance(pattern, URLPattern):
                continue
            if pattern.name in EXCLUDED_AUTH_NAMES:
                continue
            route = re.sub(r"<[^>]+>", "0" * 24, str(pattern.pattern))
            paths.append(f"/api/{route}")
    return paths


def _admin_session_cookie(make_user: Callable[..., User]) -> str:
    make_user(
        role=User.Role.ADMIN,
        email="owner@example.com",
        is_staff=True,
        is_superuser=True,
    )
    client = Client()
    response = client.post(
        "/admin/login/",
        {"username": "owner@example.com", "password": PASSWORD},
    )
    assert response.status_code == 302
    return client.cookies["sessionid"].value


def test_admin_session_sign_in_still_works(make_user):
    cookie = _admin_session_cookie(make_user)
    client = Client()
    client.cookies["sessionid"] = cookie

    page = client.get(reverse("admin:identity_user_changelist"))

    assert page.status_code == 200


@pytest.mark.parametrize("path", _protected_paths())
def test_session_cookie_alone_is_refused_on_protected_routes(
    api_client, make_user, path
):
    api_client.cookies["sessionid"] = _admin_session_cookie(make_user)

    response = api_client.get(path)

    assert response.status_code == 401


def test_public_shop_routes_stay_anonymous(
    api_client, make_shop_product, make_online_stock
):
    product = make_shop_product()
    make_online_stock(product, 5)

    assert api_client.get("/api/public/products/").status_code == 200
    assert api_client.get(f"/api/public/products/{product.pk}/").status_code == 200
    assert (
        api_client.get("/api/public/cart/", {"ids": str(product.pk)}).status_code == 200
    )
    assert api_client.get("/api/public/stores/").status_code == 200
    order = api_client.post(
        "/api/public/orders/",
        {"items": [{"product_id": str(product.pk), "quantity": 1}]},
        format="json",
    )
    assert order.status_code == 201


def test_session_authentication_is_gone_from_the_json_api():
    authenticators = settings.REST_FRAMEWORK["DEFAULT_AUTHENTICATION_CLASSES"]

    assert all("SessionAuthentication" not in entry for entry in authenticators)
    assert authenticators == ["core.authentication.BearerAuthentication"]


def test_session_middleware_remains_for_django_admin():
    assert "django.contrib.sessions.middleware.SessionMiddleware" in settings.MIDDLEWARE
    assert (
        "django.contrib.auth.middleware.AuthenticationMiddleware" in settings.MIDDLEWARE
    )


def _domain_model_imports(path: pathlib.Path) -> list[str]:
    tree = ast.parse(path.read_text())
    found: list[str] = []
    for node in ast.walk(tree):
        if isinstance(node, ast.Import):
            found.extend(
                alias.name
                for alias in node.names
                if re.match(r"apps\.\w+\.models(?:\.|$)", alias.name)
            )
        elif isinstance(node, ast.ImportFrom) and node.module:
            if re.match(r"apps\.\w+\.models(?:\.|$)", node.module):
                found.append(node.module)
            elif re.match(r"apps\.\w+$", node.module) and any(
                alias.name == "models" for alias in node.names
            ):
                found.append(f"{node.module}.models")
    return found


def test_core_imports_no_domain_models():
    paths = sorted(CORE_DIR.glob("*.py"))
    assert paths
    offenders = {
        path.name: hits for path in paths if (hits := _domain_model_imports(path))
    }
    assert offenders == {}


def test_every_public_shop_view_is_allow_any_without_authentication():
    from rest_framework.permissions import AllowAny
    from rest_framework.views import APIView

    from apps.shop import api

    public_views = [
        value
        for value in vars(api).values()
        if isinstance(value, type)
        and issubclass(value, APIView)
        and value is not APIView
    ]
    assert public_views
    for view in public_views:
        assert view.permission_classes == [AllowAny], view.__name__
        assert view.authentication_classes == [], view.__name__
