"""User Story 2: the rota write path, its four refusals, and the overlap guarantee."""

import itertools
import threading

import pytest
from django.db import DatabaseError, connections
from rest_framework.test import APIClient

import apps.workforce.services as workforce_services
from apps.identity import services as identity_services
from apps.identity.models import User
from apps.workforce.models import Shift
from core.transactions import retry_on_conflict as real_retry

SHIFTS = "/api/shifts/"
ACCOUNTS = "/api/accounts/"
STORE_DENIED = "This record is outside your store access."
ROLE_DENIED = "Your role may not perform this action."
OVERLAP = "This shift overlaps another shift for the same employee."
WEEK = {"from": "2026-11-30T00:00:00Z", "to": "2026-12-07T00:00:00Z"}


def detail_url(shift):
    return f"{SHIFTS}{shift.pk}/"


def payload(
    profile, store, starts="2026-11-30T08:00:00Z", ends="2026-11-30T16:00:00Z", **extra
):
    data = {
        "employee_id": str(profile.pk),
        "store_id": str(store.pk),
        "starts_at": starts,
        "ends_at": ends,
    }
    data.update(extra)
    return data


@pytest.fixture
def downtown(make_store):
    return make_store(name="Downtown")


@pytest.fixture
def uptown(make_store):
    return make_store(name="Uptown")


@pytest.fixture
def admin(make_user):
    return make_user(role=User.Role.ADMIN, email="admin@example.com")


@pytest.fixture
def manager(make_user, downtown):
    return make_user(
        role=User.Role.MANAGER, stores=[downtown], email="manager@example.com"
    )


@pytest.fixture
def supervisor(make_user, downtown):
    return make_user(
        role=User.Role.SUPERVISOR, stores=[downtown], email="supervisor@example.com"
    )


@pytest.fixture
def barista(make_user, downtown):
    return make_user(
        role=User.Role.BARISTA, stores=[downtown], email="barista@example.com"
    )


@pytest.fixture
def profile(make_employee, barista):
    return make_employee(user=barista)


@pytest.fixture
def outsider(make_employee, make_user, uptown):
    other = make_user(
        role=User.Role.BARISTA, stores=[uptown], email="outsider@example.com"
    )
    return make_employee(user=other)


# Creation


def test_a_manager_creates_a_shift(as_user, manager, profile, downtown):
    response = as_user(manager).post(SHIFTS, payload(profile, downtown), format="json")

    assert response.status_code == 201
    assert response.data["employee_id"] == str(profile.pk)
    assert response.data["store_name"] == "Downtown"
    assert Shift.objects.count() == 1


def test_a_supervisor_creates_a_shift(as_user, supervisor, profile, downtown):
    response = as_user(supervisor).post(
        SHIFTS, payload(profile, downtown), format="json"
    )

    assert response.status_code == 201


def test_two_overlapping_shifts_are_refused(as_user, manager, profile, downtown):
    first = as_user(manager).post(SHIFTS, payload(profile, downtown), format="json")
    second = as_user(manager).post(
        SHIFTS,
        payload(profile, downtown, "2026-11-30T15:00:00Z", "2026-11-30T20:00:00Z"),
        format="json",
    )

    assert first.status_code == 201
    assert second.status_code == 400
    assert Shift.objects.count() == 1


def test_touching_endpoints_are_allowed(as_user, manager, profile, downtown):
    first = as_user(manager).post(SHIFTS, payload(profile, downtown), format="json")
    second = as_user(manager).post(
        SHIFTS,
        payload(profile, downtown, "2026-11-30T16:00:00Z", "2026-11-30T20:00:00Z"),
        format="json",
    )

    assert first.status_code == 201
    assert second.status_code == 201
    assert Shift.objects.count() == 2


def test_a_shift_crossing_midnight_is_refused(as_user, manager, profile, downtown):
    response = as_user(manager).post(
        SHIFTS,
        payload(profile, downtown, "2026-12-01T19:00:00Z", "2026-12-02T07:00:00Z"),
        format="json",
    )

    assert response.status_code == 400
    assert Shift.objects.count() == 0


def test_twelve_hours_is_allowed_and_one_second_more_is_not(
    as_user, manager, profile, downtown
):
    allowed = as_user(manager).post(
        SHIFTS,
        payload(profile, downtown, "2026-12-01T08:00:00Z", "2026-12-01T20:00:00Z"),
        format="json",
    )
    refused = as_user(manager).post(
        SHIFTS,
        payload(profile, downtown, "2026-12-02T08:00:00Z", "2026-12-02T20:00:01Z"),
        format="json",
    )

    assert allowed.status_code == 201
    assert refused.status_code == 400


def test_an_end_equal_to_the_start_is_refused(as_user, manager, profile, downtown):
    response = as_user(manager).post(
        SHIFTS,
        payload(profile, downtown, "2026-11-30T08:00:00Z", "2026-11-30T08:00:00Z"),
        format="json",
    )

    assert response.status_code == 400


def test_an_employee_of_another_store_is_refused(as_user, manager, outsider, downtown):
    response = as_user(manager).post(SHIFTS, payload(outsider, downtown), format="json")

    assert response.status_code == 400
    assert "store_id" in response.data
    assert Shift.objects.count() == 0


def test_an_unknown_employee_is_refused(as_user, manager, downtown):
    response = as_user(manager).post(
        SHIFTS,
        payload(type("P", (), {"pk": "ffffffffffffffffffffffff"})(), downtown),
        format="json",
    )

    assert response.status_code == 400
    assert "employee_id" in response.data


def test_an_unknown_store_is_refused(as_user, admin, profile):
    response = as_user(admin).post(
        SHIFTS,
        payload(profile, type("S", (), {"pk": "ffffffffffffffffffffffff"})()),
        format="json",
    )

    assert response.status_code == 400
    assert "store_id" in response.data


def test_a_barista_cannot_create_edit_or_delete(
    as_user, barista, manager, profile, downtown, make_shift
):
    create = as_user(barista).post(SHIFTS, payload(profile, downtown), format="json")
    shift = make_shift(employee=profile, store=downtown)
    edit = as_user(barista).patch(
        detail_url(shift), {"ends_at": "2026-11-30T17:00:00Z"}, format="json"
    )
    delete = as_user(barista).delete(detail_url(shift))

    assert create.status_code == 403
    assert create.data == {"detail": ROLE_DENIED}
    assert edit.status_code == 403
    assert delete.status_code == 403
    assert Shift.objects.count() == 1


# Editing


def test_a_manager_edits_the_end(as_user, manager, profile, downtown, make_shift):
    shift = make_shift(employee=profile, store=downtown)

    response = as_user(manager).patch(
        detail_url(shift), {"ends_at": "2026-11-30T17:30:00Z"}, format="json"
    )

    assert response.status_code == 200
    assert response.data["ends_at"] == "2026-11-30T17:30:00Z"
    shift.refresh_from_db()
    assert shift.ends_at.isoformat() == "2026-11-30T17:30:00+00:00"


def test_an_edit_into_an_overlap_is_refused_and_changes_nothing(
    as_user, manager, profile, downtown, make_shift
):
    shift = make_shift(employee=profile, store=downtown)
    make_shift(
        employee=profile,
        store=downtown,
        starts_at="2026-11-30T18:00:00Z",
        ends_at="2026-11-30T20:00:00Z",
    )

    response = as_user(manager).patch(
        detail_url(shift), {"ends_at": "2026-11-30T19:00:00Z"}, format="json"
    )

    assert response.status_code == 400
    shift.refresh_from_db()
    assert shift.ends_at.isoformat() == "2026-11-30T16:00:00+00:00"


def test_an_edit_crossing_midnight_is_refused(
    as_user, manager, profile, downtown, make_shift
):
    shift = make_shift(employee=profile, store=downtown)

    response = as_user(manager).patch(
        detail_url(shift), {"ends_at": "2026-12-01T01:00:00Z"}, format="json"
    )

    assert response.status_code == 400


def test_changing_the_employee_or_the_store_is_refused(
    as_user, manager, profile, outsider, downtown, uptown, make_shift
):
    shift = make_shift(employee=profile, store=downtown)

    employee_change = as_user(manager).patch(
        detail_url(shift), {"employee_id": str(outsider.pk)}, format="json"
    )
    store_change = as_user(manager).patch(
        detail_url(shift), {"store_id": str(uptown.pk)}, format="json"
    )

    assert employee_change.status_code == 400
    assert "employee_id" in employee_change.data
    assert store_change.status_code == 400
    assert "store_id" in store_change.data


def test_a_cross_store_edit_is_forbidden(
    as_user, manager, outsider, uptown, make_shift
):
    hidden = make_shift(employee=outsider, store=uptown)

    response = as_user(manager).patch(
        detail_url(hidden), {"ends_at": "2026-11-30T17:00:00Z"}, format="json"
    )

    assert response.status_code == 403
    assert response.data == {"detail": STORE_DENIED}


# Deleting


def test_a_manager_deletes_a_shift(
    as_user, manager, barista, profile, downtown, make_shift
):
    shift = make_shift(employee=profile, store=downtown)

    deleted = as_user(manager).delete(detail_url(shift))
    detail = as_user(barista).get(detail_url(shift))

    assert deleted.status_code == 204
    assert detail.status_code == 404
    assert Shift.objects.count() == 0


def test_a_cross_store_delete_is_forbidden(
    as_user, manager, outsider, uptown, make_shift
):
    hidden = make_shift(employee=outsider, store=uptown)

    response = as_user(manager).delete(detail_url(hidden))

    assert response.status_code == 403
    assert Shift.objects.count() == 1


def test_a_deactivated_employee_keeps_their_shifts(
    as_user, admin, manager, barista, profile, downtown, make_shift
):
    make_shift(employee=profile, store=downtown)

    deactivated = as_user(admin).patch(
        f"{ACCOUNTS}{barista.pk}/", {"is_active": False}, format="json"
    )
    schedule = as_user(manager).get(
        SHIFTS, {"from": "2026-11-30T00:00:00Z", "to": "2026-12-07T00:00:00Z"}
    )

    assert deactivated.status_code == 200
    assert schedule.data["count"] == 1


# Cross store overlap (FR-007)


def test_an_employee_in_two_stores_cannot_overlap_across_them(
    as_user, admin, downtown, uptown, make_employee, make_user
):
    person = make_user(
        role=User.Role.BARISTA,
        stores=[downtown, uptown],
        email="both@example.com",
    )
    profile = make_employee(user=person)

    first = as_user(admin).post(SHIFTS, payload(profile, downtown), format="json")
    second = as_user(admin).post(
        SHIFTS,
        payload(profile, uptown, "2026-11-30T15:00:00Z", "2026-11-30T20:00:00Z"),
        format="json",
    )

    assert first.status_code == 201
    assert second.status_code == 400
    assert second.data == {"starts_at": [OVERLAP]}
    assert Shift.objects.filter(employee_id=profile.pk).count() == 1


# Supervisor writes (US2/AC9)


def test_a_supervisor_edits_the_end(as_user, supervisor, profile, downtown, make_shift):
    shift = make_shift(employee=profile, store=downtown)

    response = as_user(supervisor).patch(
        detail_url(shift), {"ends_at": "2026-11-30T17:00:00Z"}, format="json"
    )

    assert response.status_code == 200
    assert response.data["ends_at"] == "2026-11-30T17:00:00Z"


def test_a_supervisor_deletes_a_shift(
    as_user, supervisor, profile, downtown, make_shift
):
    shift = make_shift(employee=profile, store=downtown)

    response = as_user(supervisor).delete(detail_url(shift))

    assert response.status_code == 204
    assert Shift.objects.count() == 0


# Store lifecycle (FR-024, Constitution Principle 4)


def test_deleting_a_store_removes_its_shifts_and_its_schedule(
    as_user, admin, manager, profile, downtown, make_shift
):
    make_shift(employee=profile, store=downtown)
    before = as_user(manager).get(SHIFTS, WEEK)

    deleted = as_user(admin).delete(f"/api/stores/{downtown.pk}/")
    after = as_user(manager).get(SHIFTS, WEEK)

    assert before.data["count"] == 1
    assert deleted.status_code == 204
    assert Shift.objects.count() == 0
    assert after.data["count"] == 0
    assert after.data["results"] == []


# Concurrency (FR-009, SC-004)


@pytest.mark.django_db(transaction=True)
def test_two_concurrent_overlapping_creates_keep_one_shift(
    manager, profile, downtown, monkeypatch
):
    """SC-004: the revision bump turns a stale read into one 201 and one 400.

    The first writer is held inside ``Shift.objects.create``: its overlap check
    has passed and it already holds the store's revision document. Only then
    does the second request start, so it reads the state before the winner
    committed and collides on that same revision document. Once the winner
    commits, the loser's retry replays the whole operation, sees the stored row,
    and answers 400 with the overlap message. Delete the bump and both writers
    commit, which is the failure this test exists to catch.
    """
    winner_ready = threading.Event()
    loser_conflicted = threading.Event()
    winner_committed = threading.Event()
    outcomes = []
    lock = threading.Lock()
    real_create = Shift.objects.create
    calls = itertools.count()

    def gated_create(**fields):
        if next(calls) == 0:
            winner_ready.set()
            assert loser_conflicted.wait(timeout=10)
        return real_create(**fields)

    def observing_retry(operation, **kwargs):
        """Report the loser's conflict, then let it retry after the winner ends."""

        def observed():
            try:
                return operation()
            except DatabaseError:
                loser_conflicted.set()
                assert winner_committed.wait(timeout=10)
                raise

        return real_retry(observed, **kwargs)

    monkeypatch.setattr(Shift.objects, "create", gated_create)
    monkeypatch.setattr(workforce_services, "retry_on_conflict", observing_retry)
    pair = identity_services.issue_token_pair(manager)

    def post_shift(finished=None):
        client = APIClient()
        client.credentials(HTTP_AUTHORIZATION=f"Bearer {pair['access_token']}")
        try:
            response = client.post(SHIFTS, payload(profile, downtown), format="json")
            with lock:
                outcomes.append(response)
        finally:
            connections.close_all()
            if finished is not None:
                finished.set()

    winner = threading.Thread(target=post_shift, args=(winner_committed,))
    winner.start()
    assert winner_ready.wait(timeout=10)
    loser = threading.Thread(target=post_shift)
    loser.start()
    loser.join(timeout=30)
    winner.join(timeout=30)

    assert len(outcomes) == 2
    assert sorted(response.status_code for response in outcomes) == [201, 400]
    refused = next(r for r in outcomes if r.status_code == 400)
    assert refused.data == {"starts_at": [OVERLAP]}
    assert Shift.objects.filter(employee_id=profile.pk).count() == 1
