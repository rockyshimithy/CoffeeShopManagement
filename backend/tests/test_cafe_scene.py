"""Source asserts for the M5 3D cafe scene.

These three tests read the scene's source files. They need no database, no
browser, and no build, and they fail when one of the rules in the interaction
contract stops holding.
"""

import os
import re
from pathlib import Path
from urllib.parse import urlsplit

REPO_ROOT = Path(__file__).resolve().parents[2]
SRC_ROOT = Path(
    os.environ.get("CAFE_SRC_ROOT", str(REPO_ROOT / "frontends" / "3d-cafe" / "src"))
)

SERVICES = ("Software Engineering", "3D", "Cooking", "Games", "VR/XR")

REQUEST_TERMS = (
    "fetch(",
    "XMLHttpRequest",
    "WebSocket",
    "EventSource",
    "navigator.sendBeacon",
)

URL_PATTERN = re.compile(r"https?://[^\s\"'<>)]+")
SHOP_URL_PATTERN = re.compile(r"shopUrl\s*:\s*\"([^\"]*)\"")
ARRAY_PATTERN = re.compile(r"export\s+const\s+SERVICES\s*=\s*\[(.*?)\]", re.DOTALL)
STRING_PATTERN = re.compile(r"\"([^\"]*)\"")
FALLBACK_PATTERN = re.compile(
    r"<section[^>]*id=\"fallback\"[^>]*>(.*?)</section>", re.DOTALL
)
TAG_PATTERN = re.compile(r"<[^>]+>")


def read_source(name: str) -> str:
    """Read one file from the scene source directory."""
    return (SRC_ROOT / name).read_text(encoding="utf-8")


def source_files() -> list[Path]:
    """List every file under the scene source directory."""
    return sorted(path for path in SRC_ROOT.rglob("*") if path.is_file())


def shop_url() -> str:
    """Read the committed shop address from config.js."""
    match = SHOP_URL_PATTERN.search(read_source("config.js"))
    assert match is not None, "config.js has no shopUrl value"
    return match.group(1)


def is_comment(line: str) -> bool:
    """Tell whether a line is a comment, which the URL rule ignores."""
    stripped = line.strip()
    return stripped.startswith(("//", "/*", "*", "<!--"))


def test_shop_url_is_absolute_http() -> None:
    """The committed address is absolute, http or https, and not empty."""
    value = shop_url()
    assert value != "", "shopUrl is empty"
    parsed = urlsplit(value)
    assert parsed.scheme in {"http", "https"}, f"shopUrl scheme is {parsed.scheme!r}"
    assert parsed.netloc != "", f"shopUrl is not absolute: {value!r}"


def test_no_runtime_requests_and_only_the_shop_default() -> None:
    """No request primitive, and no absolute URL outside the two allowed spots."""
    default = shop_url()
    for path in source_files():
        text = path.read_text(encoding="utf-8")
        for number, line in enumerate(text.splitlines(), start=1):
            if is_comment(line):
                continue
            for term in REQUEST_TERMS:
                assert term not in line, f"{path.name}:{number} uses {term!r}"
            for url in URL_PATTERN.findall(line):
                allowed_here = (
                    path.name == "config.js" and "shopUrl" in line and url == default
                ) or (
                    path.name == "index.html"
                    and 'id="fallback-shop"' in line
                    and url == default
                )
                assert allowed_here, (
                    f"{path.name}:{number} carries an absolute URL: {url!r}"
                )


def test_services_match_the_five_names() -> None:
    """services.js holds the five names in order, and the fallback repeats them."""
    match = ARRAY_PATTERN.search(read_source("services.js"))
    assert match is not None, "services.js has no SERVICES array"
    names = tuple(STRING_PATTERN.findall(match.group(1)))
    assert names == SERVICES, f"services.js holds {names!r}"

    fallback = FALLBACK_PATTERN.search(read_source("index.html"))
    assert fallback is not None, "index.html has no #fallback section"
    words = TAG_PATTERN.sub(" ", fallback.group(1))
    text = " ".join(words.split())
    assert ", ".join(SERVICES) in text, (
        "the fallback does not list the five names in order"
    )
