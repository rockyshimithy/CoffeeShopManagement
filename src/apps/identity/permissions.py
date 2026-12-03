from bson import ObjectId
from django.db.models import QuerySet
from rest_framework.exceptions import PermissionDenied

from .models import User

STORE_DENIED = "This record is outside your store access."
ROLE_DENIED = "Your role may not perform this action."
LAST_ADMIN_DENIED = "The last active admin cannot be deactivated or demoted."

ADMIN_ROLE = User.Role.ADMIN


def is_admin(actor: User | None) -> bool:
    """ADMIN is the only role that bypasses the store filter (FR-013, I1)."""
    return actor is not None and actor.role == ADMIN_ROLE


def is_admin_role(role: str | None) -> bool:
    """Does this role value name the ADMIN role?"""
    return role == ADMIN_ROLE


ACTIONS = frozenset(
    {
        "store.create",
        "store.change",
        "store.delete",
        "account.create",
        "account.read",
        "account.change",
        "account.deactivate",
        "account.delete",
        "employee.read",
        "employee.create",
        "employee.change",
        "shift.read",
        "shift.create",
        "shift.change",
        "shift.delete",
        "product.change",
        "stock.read",
        "stock.record",
    }
)

ROLE_ACTIONS = {
    "store.create": {User.Role.ADMIN, User.Role.REGIONAL_MANAGER},
    "store.change": {User.Role.ADMIN, User.Role.REGIONAL_MANAGER},
    "store.delete": {User.Role.ADMIN},
    "account.create": {
        User.Role.ADMIN,
        User.Role.REGIONAL_MANAGER,
        User.Role.MANAGER,
    },
    "account.read": {
        User.Role.ADMIN,
        User.Role.REGIONAL_MANAGER,
        User.Role.MANAGER,
    },
    "account.change": {
        User.Role.ADMIN,
        User.Role.REGIONAL_MANAGER,
        User.Role.MANAGER,
    },
    "account.deactivate": {
        User.Role.ADMIN,
        User.Role.REGIONAL_MANAGER,
        User.Role.MANAGER,
    },
    "account.delete": {
        User.Role.ADMIN,
    },
    "employee.read": {
        User.Role.ADMIN,
        User.Role.REGIONAL_MANAGER,
        User.Role.MANAGER,
        User.Role.SUPERVISOR,
        User.Role.BARISTA,
    },
    "employee.create": {
        User.Role.ADMIN,
        User.Role.REGIONAL_MANAGER,
        User.Role.MANAGER,
    },
    "employee.change": {
        User.Role.ADMIN,
        User.Role.REGIONAL_MANAGER,
        User.Role.MANAGER,
    },
    "shift.read": {
        User.Role.ADMIN,
        User.Role.REGIONAL_MANAGER,
        User.Role.MANAGER,
        User.Role.SUPERVISOR,
        User.Role.BARISTA,
    },
    "shift.create": {
        User.Role.ADMIN,
        User.Role.REGIONAL_MANAGER,
        User.Role.MANAGER,
        User.Role.SUPERVISOR,
    },
    "shift.change": {
        User.Role.ADMIN,
        User.Role.REGIONAL_MANAGER,
        User.Role.MANAGER,
        User.Role.SUPERVISOR,
    },
    "shift.delete": {
        User.Role.ADMIN,
        User.Role.REGIONAL_MANAGER,
        User.Role.MANAGER,
        User.Role.SUPERVISOR,
    },
    "product.change": {
        User.Role.ADMIN,
        User.Role.REGIONAL_MANAGER,
    },
    "stock.read": {
        User.Role.ADMIN,
        User.Role.REGIONAL_MANAGER,
        User.Role.MANAGER,
        User.Role.SUPERVISOR,
        User.Role.BARISTA,
    },
    "stock.record": {
        User.Role.ADMIN,
        User.Role.REGIONAL_MANAGER,
        User.Role.MANAGER,
        User.Role.SUPERVISOR,
    },
}

# The roles each actor may hand out (FR-014A, FR-014B).
GRANTABLE_ROLES = {
    User.Role.ADMIN: frozenset(User.Role.values),
    User.Role.REGIONAL_MANAGER: frozenset({User.Role.BARISTA, User.Role.SUPERVISOR}),
    User.Role.MANAGER: frozenset({User.Role.BARISTA, User.Role.SUPERVISOR}),
}


def can(actor: User | None, action: str, store_id: ObjectId | None = None) -> bool:
    """Return True when the actor may perform the action, optionally in one store.

    The role decides the action, the store assignment decides the scope, and
    ADMIN is the only role that skips the store check.
    """
    if actor is None or not actor.is_active:
        return False
    allowed = ROLE_ACTIONS.get(action)
    if allowed is None or actor.role not in allowed:
        return False
    if store_id is None or actor.role == User.Role.ADMIN:
        return True
    return store_id in actor.store_ids


def scope_stores(
    queryset: QuerySet,
    actor: User,
    field: str = "store_id",
    overlap: bool = False,
) -> QuerySet:
    """Limit a queryset to the actor's store assignments.

    ``field`` is the name of a store reference on the queryset's model, so a
    ``Shift`` uses the default ``store_id`` and a ``Store`` list passes
    ``field="pk"``. A scalar reference uses ``in``; an array reference such as
    ``User.store_ids`` must pass ``overlap=True``, because ``in`` on an array
    field compares whole arrays instead of matching one element.
    """
    if actor.role == User.Role.ADMIN:
        return queryset
    lookup = "overlap" if overlap else "in"
    return queryset.filter(**{f"{field}__{lookup}": actor.store_ids})


def require_store_access(actor: User, store_id: ObjectId | None) -> None:
    if actor.role == User.Role.ADMIN:
        return
    if store_id is None or store_id not in actor.store_ids:
        raise PermissionDenied(STORE_DENIED)


def scope_store_ids(actor: User, store_id: ObjectId | None = None) -> list[ObjectId]:
    """The store ids a scoped query will actually see.

    One store when ``store_id`` is given, after checking the actor may reach it.
    Otherwise the actor's assignments, and every store for ADMIN. This keeps the
    ADMIN bypass inside the helper, so no other module compares a role to decide
    what a query may see.
    """
    if store_id is not None:
        require_store_access(actor, store_id)
        return [store_id]
    if actor.role == User.Role.ADMIN:
        from apps.stores.services import all_store_ids

        return list(all_store_ids())
    return list(actor.store_ids)


def require_action(actor: User, action: str, store_id: ObjectId | None = None) -> None:
    if not can(actor, action):
        raise PermissionDenied(ROLE_DENIED)
    if store_id is not None:
        require_store_access(actor, store_id)


def reaches_every_store(actor: User) -> bool:
    """Does this actor's scope cover every store that exists?

    The online pool belongs to no store, so it is reachable only by an actor
    whose assignments already cover everything: ADMIN, and in practice a
    regional manager, because creating a store adds it to their assignments.
    Asking the question this way keeps the answer inside the helper, so no other
    module compares a role to decide what a query may see (SC-006).
    """
    if actor.role == User.Role.ADMIN:
        return True
    from apps.stores.services import all_store_ids

    return set(actor.store_ids) == set(all_store_ids())


def require_stock_access(actor: User, store_id: ObjectId | None) -> None:
    """Store access for a stock write or read, with the online pool as a case.

    ``store_id`` is the store of a branch pool, or ``None`` for the online pool.
    """
    if store_id is None:
        if not reaches_every_store(actor):
            raise PermissionDenied(STORE_DENIED)
        return
    require_store_access(actor, store_id)


ACCOUNT_MANAGED_ROLES = frozenset({User.Role.BARISTA, User.Role.SUPERVISOR})


def grantable_roles(actor: User) -> frozenset[str]:
    """The roles this actor may hand out (FR-014A, FR-014B)."""
    return GRANTABLE_ROLES.get(actor.role, frozenset())


def require_grantable_role(actor: User, role: str) -> str:
    if role not in grantable_roles(actor):
        raise PermissionDenied(ROLE_DENIED)
    return role


def require_assignable_stores(actor: User, store_ids: list[ObjectId]) -> None:
    """A manager may only assign a store they are assigned to (FR-014A)."""
    if actor.role != User.Role.MANAGER:
        return
    if any(store_id not in actor.store_ids for store_id in store_ids):
        raise PermissionDenied(STORE_DENIED)


def is_regional_manager(user: User) -> bool:
    """A regional manager holds every store through assignments (FR-013A)."""
    return user.role == User.Role.REGIONAL_MANAGER


def is_active_admin(user: User) -> bool:
    return user.is_active and user.role == User.Role.ADMIN


def keeps_admin_scope(role: str, is_active: bool) -> bool:
    """Does this role and active flag leave the account an active admin?"""
    return role == User.Role.ADMIN and is_active


def lists_only_store_staff(actor: User) -> bool:
    """A manager lists BARISTA and SUPERVISOR accounts, not their peers."""
    return actor.role == User.Role.MANAGER


def may_read_employee_email(actor: User | None) -> bool:
    """A barista reads employee names only, never the address."""
    return actor is None or actor.role != User.Role.BARISTA


def regional_managers() -> QuerySet[User]:
    """The regional manager accounts, the ones a new store is appended to."""
    return User.objects.filter(role=User.Role.REGIONAL_MANAGER)


def active_admins() -> QuerySet[User]:
    """The active admin accounts, for the last-admin rule (FR-015)."""
    return User.objects.filter(role=User.Role.ADMIN, is_active=True)


def shares_a_store(actor: User, target: User) -> bool:
    return bool(set(actor.store_ids) & set(target.store_ids))


def require_account_access(actor: User, target: User) -> None:
    """Read access to one account.

    ADMIN reaches every account, and everyone reaches their own. A manager and
    a regional manager reach accounts that share one of their stores, so a
    regional manager's reach comes from assignments and not an exemption
    (FR-013A, I1). A manager is further limited to BARISTA and SUPERVISOR
    accounts (FR-014A).
    """
    if is_admin(actor) or actor.pk == target.pk:
        return
    if actor.role not in (User.Role.MANAGER, User.Role.REGIONAL_MANAGER):
        raise PermissionDenied(ROLE_DENIED)
    if lists_only_store_staff(actor) and target.role not in ACCOUNT_MANAGED_ROLES:
        raise PermissionDenied(STORE_DENIED)
    if not shares_a_store(actor, target):
        raise PermissionDenied(STORE_DENIED)


def require_account_change(actor: User, target: User) -> None:
    """Change access: an admin anywhere, and a manager or regional manager only
    BARISTA and SUPERVISOR accounts that share one of their stores."""
    if is_admin(actor) or actor.pk == target.pk:
        return
    if actor.role not in (User.Role.MANAGER, User.Role.REGIONAL_MANAGER):
        raise PermissionDenied(ROLE_DENIED)
    if target.role not in ACCOUNT_MANAGED_ROLES:
        raise PermissionDenied(ROLE_DENIED)
    if not shares_a_store(actor, target):
        raise PermissionDenied(STORE_DENIED)


def require_user_read(actor: User, user: User) -> None:
    """Read an account or its profile: admin anywhere, everyone else only a
    user who shares one of their stores."""
    if is_admin(actor):
        return
    if not shares_a_store(actor, user):
        raise PermissionDenied(STORE_DENIED)


def require_user_in_scope(actor: User, user: User) -> None:
    """Write an employee profile: admin, regional manager, and manager only,
    with the same store reach as a read."""
    if actor.role not in (
        User.Role.ADMIN,
        User.Role.REGIONAL_MANAGER,
        User.Role.MANAGER,
    ):
        raise PermissionDenied(ROLE_DENIED)
    require_user_read(actor, user)
