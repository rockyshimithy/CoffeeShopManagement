import hashlib
import secrets
from datetime import timedelta

from bson import ObjectId
from bson.errors import InvalidId
from django.conf import settings
from django.core import signing
from django.core.exceptions import ValidationError
from django.db.models import F, Q, QuerySet
from django.http import Http404
from django.utils import timezone
from django_mongodb_backend.transaction import atomic
from rest_framework import serializers
from rest_framework.exceptions import PermissionDenied

from core.transactions import retry_on_conflict

from .models import AdminGuard, Employee, RefreshToken, TokenFamily, User
from .permissions import (
    ACCOUNT_MANAGED_ROLES,
    LAST_ADMIN_DENIED,
    ROLE_DENIED,
    active_admins,
    can,
    is_active_admin,
    is_regional_manager,
    keeps_admin_scope,
    lists_only_store_staff,
    regional_managers,
    require_account_change,
    require_action,
    require_user_in_scope,
    scope_stores,
)
from .serializers import (
    AccountProfileSerializer,
    AccountWriteSerializer,
    EmployeeSerializer,
)

ADMIN_GUARD_KEY = "last-admin"
ACCESS_TOKEN_SALT = "identity.access-token"
INVALID_REFRESH_DETAIL = "Invalid refresh token."


class InvalidRefreshToken(Exception):
    """Raised when a refresh token cannot be redeemed (FR-016)."""


class _AccessTokenSigner(signing.TimestampSigner):
    """Timestamp signer whose deadline itself is already expired (FR-010)."""

    def unsign(self, value: str, max_age: int | None = None) -> str:
        result = signing.Signer.unsign(self, value)
        payload, encoded_timestamp = result.rsplit(self.sep, 1)
        if max_age is not None:
            age = signing.time.time() - signing.b62_decode(encoded_timestamp)
            if age >= max_age:
                raise signing.SignatureExpired(
                    f"Signature age {age} >= {max_age} seconds"
                )
        return payload


def hash_token(raw_token: str) -> str:
    """Return the SHA-256 hex digest stored in place of a raw token."""
    return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()


def generate_refresh_token() -> str:
    """Return a new opaque refresh token."""
    return secrets.token_urlsafe(32)


def _encode_access_token(user: User) -> str:
    payload = {"uid": str(user.pk), "ver": user.token_version}
    return _AccessTokenSigner(salt=ACCESS_TOKEN_SALT).sign_object(payload)


def _token_response(user: User, refresh_token: str) -> dict:
    return {
        "access_token": _encode_access_token(user),
        "refresh_token": refresh_token,
        "token_type": "Bearer",
        "expires_in": settings.TOKEN_ACCESS_LIFETIME_SECONDS,
    }


def account_for_access_token(raw_token: str) -> User | None:
    """Resolve the live, active user behind a signed access token (R4)."""
    try:
        payload = _AccessTokenSigner(salt=ACCESS_TOKEN_SALT).unsign_object(
            raw_token,
            max_age=settings.TOKEN_ACCESS_LIFETIME_SECONDS,
        )
    except signing.BadSignature:
        return None
    if not isinstance(payload, dict):
        return None
    user_id = payload.get("uid")
    version = payload.get("ver")
    if not isinstance(user_id, str) or not isinstance(version, int):
        return None
    try:
        user = User.objects.filter(pk=user_id).first()
    except (ValidationError, InvalidId, ValueError, TypeError):
        return None
    if user is None or not user.is_active or user.token_version != version:
        return None
    return user


def issue_token_pair(user: User) -> dict:
    """Create a token family and its first refresh token (R2, R10, R11)."""
    now = timezone.now()
    expires_at = now + timedelta(seconds=settings.TOKEN_REFRESH_LIFETIME_SECONDS)
    TokenFamily.objects.filter(user_id=user.pk, expires_at__lte=now).delete()
    family = TokenFamily.objects.create(user_id=user.pk, expires_at=expires_at)
    raw_refresh = generate_refresh_token()
    RefreshToken.objects.create(
        family=family,
        token_hash=hash_token(raw_refresh),
        expires_at=expires_at,
    )
    return _token_response(user, raw_refresh)


def revoke_all_token_families(user_id: ObjectId) -> None:
    """Revoke every token family belonging to one account."""
    TokenFamily.objects.filter(user_id=user_id, revoked_at__isnull=True).update(
        revoked_at=timezone.now()
    )


def _bump_token_version_and_revoke(user_id: ObjectId) -> None:
    """Cut off every credential issued before a password change or deactivation."""
    User.objects.filter(pk=user_id).update(token_version=F("token_version") + 1)
    revoke_all_token_families(user_id)


def update_profile(user: User, data: dict) -> tuple[User, dict | None]:
    """Save the caller's own profile and rotate credentials on password change."""
    serializer = AccountProfileSerializer(user, data=data, partial=True)
    serializer.is_valid(raise_exception=True)
    password_changed = "password" in serializer.validated_data
    user_id = user.pk

    def operation() -> tuple[User, dict | None]:
        with atomic():
            target = User.objects.filter(pk=user_id).first()
            if target is None:
                raise Http404
            saved = serializer.save()
            pair = None
            if password_changed:
                _bump_token_version_and_revoke(user_id)
                saved.refresh_from_db()
                pair = issue_token_pair(saved)
            return saved, pair

    saved, pair = retry_on_conflict(operation)
    saved.refresh_from_db()
    return saved, pair


def create_account(actor: User, data: dict) -> User:
    """Create a staff account inside the actor's role and store limits."""
    serializer = AccountWriteSerializer(data=data, context={"actor": actor})
    serializer.is_valid(raise_exception=True)
    user = serializer.save()
    if is_regional_manager(user):
        assign_all_stores_to_regional_manager(user)
        user.refresh_from_db()
    return user


def update_account(actor: User, user: User, data: dict) -> tuple[User, dict | None]:
    """Change one account, guarding the last admin and the actor's limits.

    The guard reads a count and the save writes, so both run in one transaction
    with the guard row bumped first. That is what stops two concurrent removals
    from leaving zero admins (FR-027). A password change or a deactivation also
    bumps the token version and revokes every family in that transaction, so old
    credentials die at once (FR-007A, FR-007B).
    """
    require_account_change(actor, user)
    serializer = AccountWriteSerializer(
        user, data=data, partial=True, context={"actor": actor}
    )
    serializer.is_valid(raise_exception=True)
    new_role = serializer.validated_data.get("role", user.role)
    new_is_active = serializer.validated_data.get("is_active", user.is_active)
    keeps_admin = keeps_admin_scope(new_role, new_is_active)
    password_changed = "password" in serializer.validated_data
    deactivating = serializer.validated_data.get("is_active") is False
    actor_id = actor.pk
    user_id = user.pk

    def operation() -> tuple[User, dict | None]:
        with atomic():
            target = User.objects.filter(pk=user_id).first()
            if target is None:
                raise Http404
            _take_admin_slot()
            ensure_admin_remains(target, keeps_admin=keeps_admin)
            saved = serializer.save()
            if is_regional_manager(saved):
                assign_all_stores_to_regional_manager(saved)
            pair = None
            if password_changed or deactivating:
                _bump_token_version_and_revoke(user_id)
                saved.refresh_from_db()
                if password_changed and actor_id == user_id:
                    pair = issue_token_pair(saved)
            return saved, pair

    saved, pair = retry_on_conflict(operation)
    saved.refresh_from_db()
    return saved, pair


def create_employee(actor: User, data: dict) -> Employee:
    """Attach an employee profile to an account the actor may reach."""
    if not can(actor, "employee.create"):
        raise PermissionDenied(ROLE_DENIED)
    serializer = EmployeeSerializer(data=data, context={"actor": actor})
    serializer.is_valid(raise_exception=True)
    user = User.objects.filter(pk=serializer.validated_data["user_id"]).first()
    if user is None:
        raise serializers.ValidationError(
            {"user_id": ["No account exists with this id."]}
        )
    if Employee.objects.filter(user_id=user.pk).exists():
        raise serializers.ValidationError(
            {"user_id": ["This account already has an employee profile."]}
        )
    require_user_in_scope(actor, user)
    return Employee.objects.create(
        user_id=user.pk, hire_date=serializer.validated_data["hire_date"]
    )


def update_employee(actor: User, employee: Employee, data: dict) -> Employee:
    """Change the hire date, after the same reach check as creation."""
    if not can(actor, "employee.change"):
        raise PermissionDenied(ROLE_DENIED)
    require_user_in_scope(actor, employee.user)
    serializer = EmployeeSerializer(
        employee, data=data, partial=True, context={"actor": actor}
    )
    serializer.is_valid(raise_exception=True)
    serializer.save()
    return employee


def visible_employees(actor: User) -> QuerySet[Employee]:
    """Profiles the actor may list, scoped through the linked account's stores.

    ADMIN is the only role the scope helper leaves unfiltered, so a regional
    manager sees every profile through store assignments rather than through a
    filter exemption (I1, FR-013A, FR-018).
    """
    require_action(actor, "employee.read")
    queryset = Employee.objects.select_related("user")
    return scope_stores(queryset, actor, field="user__store_ids", overlap=True)


def visible_accounts(actor: User) -> QuerySet[User]:
    """The accounts an actor may list.

    ADMIN is the only role the scope helper leaves unfiltered. Everyone else, a
    regional manager included, sees the accounts that share one of their stores
    (I1, FR-018); a manager is further limited to BARISTA and SUPERVISOR
    accounts plus their own (FR-014A).
    """
    require_action(actor, "account.read")
    scoped = scope_stores(User.objects.all(), actor, field="store_ids", overlap=True)
    if lists_only_store_staff(actor):
        return scoped.filter(Q(role__in=ACCOUNT_MANAGED_ROLES) | Q(pk=actor.pk))
    return scoped


def active_account_by_email(email: str) -> User | None:
    """Public read for the populate command: the active account with this address."""
    return User.objects.filter(email=email, is_active=True).first()


def active_admin_exists() -> bool:
    """Public read for the bootstrap command: is there an active admin?"""
    return active_admins().exists()


def employee_store_ids(employee_id: ObjectId) -> list[ObjectId] | None:
    """Public read for workforce: the stores one employee profile belongs to.

    ``None`` means no profile has that id. The stores come from the linked
    account, which is the single source of scope for a person. Two plain finds
    instead of a join, so this stays usable inside a transaction.
    """
    user_id = (
        Employee.objects.filter(pk=employee_id)
        .values_list("user_id", flat=True)
        .first()
    )
    if user_id is None:
        return None
    store_ids = (
        User.objects.filter(pk=user_id).values_list("store_ids", flat=True).first()
    )
    return list(store_ids or [])


def renew_token_pair(raw_token: str) -> dict:
    """Rotate a refresh token inside one transaction (R3, FR-011 to FR-016).

    The conditional update on ``spent_at`` is the guard: a zero update count
    means the token was already spent, so the whole family is revoked and the
    caller refused. The revocation commits before the refusal is raised.
    """
    token_hash = hash_token(raw_token)

    def operation() -> dict | None:
        now = timezone.now()
        with atomic():
            record = (
                RefreshToken.objects.filter(token_hash=token_hash)
                .select_related("family")
                .first()
            )
            if record is None:
                return None
            family = record.family
            user = User.objects.filter(pk=family.user_id).first()
            if (
                family.revoked_at is not None
                or family.expires_at <= now
                or user is None
                or not user.is_active
            ):
                return None
            spent = RefreshToken.objects.filter(
                pk=record.pk, spent_at__isnull=True
            ).update(spent_at=now)
            if spent == 0:
                TokenFamily.objects.filter(
                    pk=family.pk, revoked_at__isnull=True
                ).update(revoked_at=now)
                User.objects.filter(pk=user.pk).update(
                    token_version=F("token_version") + 1
                )
                return None
            raw_replacement = generate_refresh_token()
            RefreshToken.objects.create(
                family=family,
                token_hash=hash_token(raw_replacement),
                expires_at=family.expires_at,
            )
            return _token_response(user, raw_replacement)

    pair = retry_on_conflict(operation)
    if pair is None:
        raise InvalidRefreshToken
    return pair


def revoke_token_family(raw_token: str) -> None:
    """Revoke the family a refresh token belongs to, if one matches."""
    token_hash = hash_token(raw_token)
    family_id = (
        RefreshToken.objects.filter(token_hash=token_hash)
        .values_list("family_id", flat=True)
        .first()
    )
    if family_id is None:
        return
    TokenFamily.objects.filter(pk=family_id, revoked_at__isnull=True).update(
        revoked_at=timezone.now()
    )


def _update_store_ids(user_id: ObjectId, store_ids: list[ObjectId]) -> None:
    User.objects.filter(pk=user_id).update(store_ids=store_ids)


def add_store_to_regional_managers(store_id: ObjectId) -> None:
    """Append a new store to every regional manager.

    The write replaces the whole list, so the read and the write must share one
    transaction. That transaction opens here, not in the caller: MongoDB aborts
    one of two conflicting writes with a ``DatabaseError`` instead of dropping an
    append, and the caller retries.
    """
    rows = regional_managers().values_list("pk", "store_ids")
    with atomic():
        for user_id, store_ids in rows:
            if store_id not in store_ids:
                _update_store_ids(user_id, [*store_ids, store_id])


def remove_store_from_all_users(store_id: ObjectId) -> None:
    """Remove a deleted store from every account, inside one transaction."""
    rows = User.objects.filter(store_ids__contains=[store_id]).values_list(
        "pk", "store_ids"
    )
    with atomic():
        for user_id, store_ids in rows:
            remaining = [known for known in store_ids if known != store_id]
            if len(remaining) != len(store_ids):
                _update_store_ids(user_id, remaining)


def assign_all_stores_to_regional_manager(user: User) -> None:
    from apps.stores.services import all_store_ids

    _update_store_ids(user.pk, list(all_store_ids()))


def ensure_admin_remains(user: User, *, keeps_admin: bool) -> None:
    """Refuse to remove the only active admin from the admin role.

    Must be called inside the transaction that already took the admin slot, so
    the count cannot be stale against a concurrent removal.
    """
    if not is_active_admin(user):
        return
    if keeps_admin:
        return
    # exists() and not count(): this backend compiles count() with a $unionWith
    # stage, which MongoDB refuses inside a multi-document transaction.
    others = active_admins().exclude(pk=user.pk).exists()
    if not others:
        raise PermissionDenied(LAST_ADMIN_DENIED)


def _take_admin_slot() -> None:
    """Bump the one row every admin-removing transaction writes.

    A concurrent create that loses the race raises a duplicate key error, which
    is a ``DatabaseError``, so the caller's ``retry_on_conflict`` replays and
    takes the update path.
    """
    bumped = AdminGuard.objects.filter(key=ADMIN_GUARD_KEY).update(
        revision=F("revision") + 1
    )
    if not bumped:
        AdminGuard.objects.create(key=ADMIN_GUARD_KEY)


def delete_account(actor: User, user: User) -> None:
    """Delete an account, its employee profile, and that profile's shifts.

    The profile and the shifts leave through the cascades declared on the
    models. The store revisions are bumped by hand, because a cascade writes no
    revision and a cached schedule would otherwise keep naming the deleted
    person.
    """
    if not can(actor, "account.delete"):
        raise PermissionDenied(ROLE_DENIED)
    user_id = user.pk

    def operation():
        with atomic():
            target = User.objects.filter(pk=user_id).first()
            if target is None:
                raise Http404
            _take_admin_slot()
            ensure_admin_remains(target, keeps_admin=False)
            _bump_stores_of_deleted_shifts(user_id)
            User.objects.filter(pk=user_id).delete()

    return retry_on_conflict(operation)


def _bump_stores_of_deleted_shifts(user_id: ObjectId) -> None:
    """Move the cache token of every store that is about to lose a shift."""
    from apps.workforce.services import bump_store_revisions, shift_store_ids

    profile = Employee.objects.filter(user_id=user_id).first()
    if profile is None:
        return
    store_ids = shift_store_ids(profile.pk)
    if store_ids:
        bump_store_revisions(store_ids)
