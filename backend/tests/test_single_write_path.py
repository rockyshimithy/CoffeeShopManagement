"""SC-003, SC-004, and SC-006 as searchable facts, not intentions.

One module writes stock, and no role is compared outside the permission helper.
Both are read straight off the source, so a later commit cannot quietly break
them.
"""

import pathlib
import re

ROOT = pathlib.Path(__file__).resolve().parents[1]
SRC = ROOT
PACKAGE = SRC / "apps" / "inventory"
HELPER = SRC / "apps" / "identity" / "permissions.py"
WRITE_PATH = "services.py"

# A role comparison is a `.role` attribute or a `"role"` key on one side of a
# comparison, or a Role constant on the other. Sources of the vocabulary alone,
# such as `User.Role.choices` in a filter, are not decisions and are not caught.
ROLE_COMPARISON = re.compile(
    r"\.role\s*(==|!=|\bin\b|\bnot in\b)"
    r'|\.get\("role"\)\s*(==|!=)'
    r"|(==|!=)\s*(User|self\.model)\.Role\."
)
WRITE_CALLS = (
    ".create(",
    ".update(",
    ".update_one(",
    ".delete(",
    ".save(",
    ".bulk_create(",
    ".bulk_update(",
)


def _modules():
    return sorted(PACKAGE.glob("*.py"))


def _modules_under_src():
    """Every source module, minus the generated migrations and the test suite."""
    return sorted(
        path
        for path in SRC.rglob("*.py")
        if "migrations" not in path.parts and "tests" not in path.parts
    )


def _lines(path):
    return [line.strip() for line in path.read_text().splitlines()]


def _write_lines(path):
    return [line for line in _lines(path) if any(call in line for call in WRITE_CALLS)]


def test_the_package_is_where_we_think_it_is():
    names = [path.name for path in _modules()]
    assert "services.py" in names
    assert "models.py" in names


def test_only_the_service_writes():
    """FR-024: no second write path exists, in this context or beside it."""
    offenders = {
        path.name: _write_lines(path)
        for path in _modules()
        if path.name != WRITE_PATH and _write_lines(path)
    }
    assert offenders == {}


def test_the_service_really_does_write():
    """Guards the test above: an empty services.py would also pass it."""
    lines = " ".join(_write_lines(PACKAGE / WRITE_PATH))
    assert ".create(" in lines
    assert ".update(" in lines


def test_the_helper_really_decides_roles():
    """Guards the scan below: an empty helper would also pass it."""
    text = HELPER.read_text()
    assert "def can(" in text
    assert "User.Role.ADMIN" in text


def test_no_role_comparison_outside_the_helper():
    """SC-004: authorization is decided in identity.permissions and nowhere else.

    The scan covers every ``backend/`` module outside the helper, so a later context
    cannot add a second role decision either.
    """
    offenders = {
        str(path.relative_to(SRC)): [
            line.strip()
            for line in path.read_text().splitlines()
            if ROLE_COMPARISON.search(line)
        ]
        for path in _modules_under_src()
        if path != HELPER
    }
    assert {name: hits for name, hits in offenders.items() if hits} == {}


def test_the_admin_cannot_write():
    """FR-027: the admin is not a legal write path for stock."""
    text = (PACKAGE / "admin.py").read_text()
    assert text.count("return False") == 6
