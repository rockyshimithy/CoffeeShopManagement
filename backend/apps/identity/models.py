from django.contrib.auth.models import AbstractUser
from django.db import models
from django_mongodb_backend.fields import ArrayField, ObjectIdField

from .managers import UserManager


class User(AbstractUser):
    class Role(models.TextChoices):
        ADMIN = "ADMIN", "Admin"
        REGIONAL_MANAGER = "REGIONAL_MANAGER", "Regional manager"
        MANAGER = "MANAGER", "Manager"
        SUPERVISOR = "SUPERVISOR", "Supervisor"
        BARISTA = "BARISTA", "Barista"

    username = None
    email = models.EmailField(unique=True)
    role = models.CharField(max_length=32, choices=Role.choices)
    store_ids = ArrayField(ObjectIdField(), default=list)
    token_version = models.PositiveIntegerField(default=0)

    objects = UserManager()

    USERNAME_FIELD = "email"
    REQUIRED_FIELDS = []

    class Meta:
        indexes = [
            models.Index(fields=["store_ids"]),
            models.Index(fields=["role", "is_active"]),
        ]

    def __str__(self) -> str:
        return self.email


class TokenFamily(models.Model):
    """One credential event: sign in or self-service password change.

    The family owns the fixed absolute deadline and revocation, so revoking a
    family refuses every token issued under it (R2, R10).
    """

    user = models.ForeignKey(
        User, on_delete=models.CASCADE, related_name="token_families"
    )
    created_at = models.DateTimeField(auto_now_add=True)
    expires_at = models.DateTimeField()
    revoked_at = models.DateTimeField(null=True, blank=True)

    class Meta:
        indexes = [
            models.Index(fields=["expires_at"]),
        ]

    def __str__(self) -> str:
        return f"TokenFamily {self.pk} for user {self.user_id}"


class RefreshToken(models.Model):
    """One opaque refresh token, stored only as its SHA-256 hex digest."""

    family = models.ForeignKey(
        TokenFamily, on_delete=models.CASCADE, related_name="refresh_tokens"
    )
    token_hash = models.CharField(max_length=64, unique=True)
    created_at = models.DateTimeField(auto_now_add=True)
    spent_at = models.DateTimeField(null=True, blank=True)
    expires_at = models.DateTimeField()

    class Meta:
        indexes = [
            models.Index(fields=["expires_at"]),
        ]

    def __str__(self) -> str:
        return f"RefreshToken {self.pk} in family {self.family_id}"


class Employee(models.Model):
    user = models.OneToOneField(User, on_delete=models.CASCADE, related_name="employee")
    hire_date = models.DateField()

    def __str__(self) -> str:
        return f"{self.user} ({self.hire_date})"


class AdminGuard(models.Model):
    """One row that serializes every change which can remove an active admin.

    The last-admin rule reads a count and then writes. Under snapshot isolation
    two concurrent removals each read a count that still contains the other
    target, so both pass. Writing this row inside the transaction gives them a
    document in common, MongoDB aborts one, and the replay re-counts.
    """

    key = models.CharField(max_length=16, unique=True, default="last-admin")
    revision = models.PositiveIntegerField(default=0)

    def __str__(self) -> str:
        return f"{self.key}: {self.revision}"
