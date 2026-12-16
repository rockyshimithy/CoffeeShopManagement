from django.contrib.auth.password_validation import validate_password
from rest_framework import serializers

from core.fields import ObjectIdField

from .models import Employee, User
from .permissions import (
    may_read_employee_email,
    require_assignable_stores,
    require_grantable_role,
)

READ_ONLY_PROFILE_FIELDS = ("role", "store_ids", "is_active")

ACCOUNT_FIELDS = (
    "id",
    "email",
    "role",
    "store_ids",
    "is_active",
    "first_name",
    "last_name",
    "date_joined",
)

DUPLICATE_EMAIL = "An account with this email already exists."


class LoginSerializer(serializers.Serializer):
    email = serializers.EmailField()
    password = serializers.CharField(trim_whitespace=False, write_only=True)

    def validate_email(self, value: str) -> str:
        return value.strip().lower()


class RefreshTokenSerializer(serializers.Serializer):
    """The one credential for renewal and sign out."""

    refresh_token = serializers.CharField(trim_whitespace=False)


def clean_email(value: str, instance: User | None = None) -> str:
    """Lowercase the address and refuse one already on another account."""
    email = value.strip().lower()
    taken = User.objects.filter(email=email)
    if instance is not None:
        taken = taken.exclude(pk=instance.pk)
    if taken.exists():
        raise serializers.ValidationError(DUPLICATE_EMAIL)
    return email


def save_account(instance: User, validated_data: dict) -> User:
    """Apply the validated fields, hashing the password when one arrives."""
    password = validated_data.pop("password", None)
    for field, value in validated_data.items():
        setattr(instance, field, value)
    if password is not None:
        instance.set_password(password)
    instance.save()
    return instance


class AccountReadSerializer(serializers.ModelSerializer):
    id = ObjectIdField(read_only=True)
    store_ids = serializers.ListField(child=ObjectIdField(), read_only=True)

    class Meta:
        model = User
        fields = ACCOUNT_FIELDS
        read_only_fields = ("role", "is_active", "date_joined")


class AccountProfileSerializer(AccountReadSerializer):
    """The caller's own account. Only the personal fields are writable here."""

    password = serializers.CharField(
        write_only=True, required=False, trim_whitespace=False
    )

    class Meta(AccountReadSerializer.Meta):
        fields = (*ACCOUNT_FIELDS, "password")
        extra_kwargs = {"email": {"required": False}}

    def to_internal_value(self, data):
        if hasattr(data, "keys"):
            for field in READ_ONLY_PROFILE_FIELDS:
                if field in data:
                    raise serializers.ValidationError(
                        {field: ["This field is read only."]}
                    )
        return super().to_internal_value(data)

    def validate_email(self, value: str) -> str:
        return clean_email(value, self.instance)

    def validate_password(self, value: str) -> str:
        user = self.instance or User(email=self.initial_data.get("email", ""))
        validate_password(value, user=user)
        return value

    def update(self, instance: User, validated_data: dict) -> User:
        return save_account(instance, validated_data)


class AccountWriteSerializer(AccountReadSerializer):
    """A staff account created or changed by an admin, manager, or regional."""

    store_ids = serializers.ListField(
        child=ObjectIdField(), required=False, default=list
    )
    password = serializers.CharField(write_only=True, trim_whitespace=False)

    class Meta(AccountReadSerializer.Meta):
        fields = (*ACCOUNT_FIELDS, "password")
        read_only_fields = ("date_joined",)
        # The case insensitive check lives in validate_email, so the case
        # sensitive one would only add a second, duplicate message.
        extra_kwargs = {"email": {"validators": []}}

    def validate_email(self, value: str) -> str:
        return clean_email(value, self.instance)

    def validate_password(self, value: str) -> str:
        user = self.instance or User(email=self.initial_data.get("email", ""))
        validate_password(value, user=user)
        return value

    def validate_role(self, value: str) -> str:
        actor = self.context.get("actor")
        if actor is not None:
            require_grantable_role(actor, value)
        return value

    def validate_store_ids(self, value):
        from apps.stores.services import known_store_ids

        known = known_store_ids(value)
        missing = [str(store_id) for store_id in value if store_id not in known]
        if missing:
            raise serializers.ValidationError(f"No store exists with id {missing[0]}.")
        actor = self.context.get("actor")
        if actor is not None:
            require_assignable_stores(actor, value)
        return value

    def create(self, validated_data: dict) -> User:
        return User.objects.create_user(**validated_data)

    def update(self, instance: User, validated_data: dict) -> User:
        return save_account(instance, validated_data)


class EmployeeSerializer(serializers.ModelSerializer):
    id = ObjectIdField(read_only=True)
    user_id = ObjectIdField()
    user_email = serializers.EmailField(source="user.email", read_only=True)
    user_name = serializers.SerializerMethodField()
    hire_date = serializers.DateField()

    class Meta:
        model = Employee
        fields = ("id", "user_id", "user_email", "user_name", "hire_date")

    def get_user_name(self, employee):
        return f"{employee.user.first_name} {employee.user.last_name}".strip()

    def validate(self, attrs):
        if self.instance is not None and "user_id" in attrs:
            raise serializers.ValidationError(
                {"user_id": ["This field cannot be changed."]}
            )
        return attrs

    def to_representation(self, instance):
        data = super().to_representation(instance)
        if not may_read_employee_email(self.context.get("actor")):
            data.pop("user_email", None)
        return data
