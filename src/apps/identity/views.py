from django.contrib.auth import authenticate
from django.db.models import QuerySet
from django_filters.rest_framework import DjangoFilterBackend
from rest_framework import generics, status
from rest_framework.exceptions import PermissionDenied
from rest_framework.permissions import AllowAny
from rest_framework.request import Request
from rest_framework.response import Response
from rest_framework.views import APIView

from core.shortcuts import object_id_or_404

from .filters import EmployeeFilter, UserFilter
from .models import Employee, User
from .permissions import (
    ROLE_DENIED,
    can,
    require_account_access,
    require_user_read,
)
from .serializers import (
    AccountProfileSerializer,
    AccountReadSerializer,
    AccountWriteSerializer,
    EmployeeSerializer,
    LoginSerializer,
    RefreshTokenSerializer,
)
from .services import (
    INVALID_REFRESH_DETAIL,
    InvalidRefreshToken,
    create_account,
    create_employee,
    delete_account,
    issue_token_pair,
    renew_token_pair,
    revoke_token_family,
    update_account,
    update_employee,
    update_profile,
    visible_accounts,
    visible_employees,
)
from .throttles import AuthLoginThrottle, AuthRefreshThrottle

INVALID_CREDENTIALS = "Invalid email or password."


class LoginView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [AuthLoginThrottle]

    def post(self, request: Request) -> Response:
        serializer = LoginSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        user = authenticate(
            request,
            username=serializer.validated_data["email"],
            password=serializer.validated_data["password"],
        )
        if user is None:
            return Response(
                {"detail": INVALID_CREDENTIALS}, status=status.HTTP_401_UNAUTHORIZED
            )
        pair = issue_token_pair(user)
        return Response({**AccountProfileSerializer(user).data, **pair})


class LogoutView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []

    def post(self, request: Request) -> Response:
        serializer = RefreshTokenSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        revoke_token_family(serializer.validated_data["refresh_token"])
        return Response(status=status.HTTP_204_NO_CONTENT)


class RefreshView(APIView):
    permission_classes = [AllowAny]
    authentication_classes = []
    throttle_classes = [AuthRefreshThrottle]

    def post(self, request: Request) -> Response:
        serializer = RefreshTokenSerializer(data=request.data)
        serializer.is_valid(raise_exception=True)
        try:
            pair = renew_token_pair(serializer.validated_data["refresh_token"])
        except InvalidRefreshToken:
            return Response(
                {"detail": INVALID_REFRESH_DETAIL},
                status=status.HTTP_401_UNAUTHORIZED,
            )
        return Response(pair)


class MeView(generics.RetrieveUpdateAPIView):
    serializer_class = AccountProfileSerializer

    def get_object(self) -> User:
        return self.request.user

    def update(self, request: Request, *args, **kwargs) -> Response:
        user, pair = update_profile(request.user, request.data)
        data = dict(AccountProfileSerializer(user).data)
        if pair is not None:
            data.update(pair)
        return Response(data)


class AccountAccessMixin:
    """Only admins, regional managers, and managers reach the accounts API."""

    def initial(self, request: Request, *args, **kwargs) -> None:
        super().initial(request, *args, **kwargs)
        if not can(request.user, "account.read"):
            raise PermissionDenied(ROLE_DENIED)


class AccountListCreateView(AccountAccessMixin, generics.ListCreateAPIView):
    filter_backends = (DjangoFilterBackend,)
    filterset_class = UserFilter

    def get_queryset(self) -> QuerySet[User]:
        return visible_accounts(self.request.user).order_by("email")

    def get_serializer_class(self) -> type:
        if self.request.method == "POST":
            return AccountWriteSerializer
        return AccountReadSerializer

    def create(self, request: Request, *args, **kwargs) -> Response:
        user = create_account(request.user, request.data)
        return Response(
            AccountReadSerializer(user).data, status=status.HTTP_201_CREATED
        )


class AccountDetailView(AccountAccessMixin, generics.GenericAPIView):
    def get_object(self) -> User:
        target = object_id_or_404(User, self.kwargs["pk"])
        require_account_access(self.request.user, target)
        return target

    def get(self, request: Request, *args, **kwargs) -> Response:
        return Response(AccountReadSerializer(self.get_object()).data)

    def patch(self, request: Request, *args, **kwargs) -> Response:
        target = self.get_object()
        user, pair = update_account(request.user, target, request.data)
        data = dict(AccountReadSerializer(user).data)
        if pair is not None:
            data.update(pair)
        return Response(data)

    def delete(self, request: Request, *args, **kwargs) -> Response:
        delete_account(request.user, self.get_object())
        return Response(status=status.HTTP_204_NO_CONTENT)


class ActorContextMixin:
    """Give the serializer the actor, so it can shape the response by role."""

    def get_serializer_context(self) -> dict:
        context = super().get_serializer_context()
        context["actor"] = self.request.user
        return context


class EmployeeListCreateView(ActorContextMixin, generics.ListCreateAPIView):
    serializer_class = EmployeeSerializer
    filter_backends = (DjangoFilterBackend,)
    filterset_class = EmployeeFilter

    def get_queryset(self) -> QuerySet[Employee]:
        return visible_employees(self.request.user).order_by("-hire_date")

    def create(self, request: Request, *args, **kwargs) -> Response:
        employee = create_employee(request.user, request.data)
        return Response(
            self.get_serializer(employee).data, status=status.HTTP_201_CREATED
        )


class EmployeeDetailView(ActorContextMixin, generics.GenericAPIView):
    serializer_class = EmployeeSerializer

    def get_object(self) -> Employee:
        employee = object_id_or_404(Employee, self.kwargs["pk"])
        require_user_read(self.request.user, employee.user)
        return employee

    def get(self, request: Request, *args, **kwargs) -> Response:
        return Response(self.get_serializer(self.get_object()).data)

    def patch(self, request: Request, *args, **kwargs) -> Response:
        employee = self.get_object()
        updated = update_employee(request.user, employee, request.data)
        return Response(self.get_serializer(updated).data)
