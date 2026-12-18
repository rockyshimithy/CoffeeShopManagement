"""Database-free source asserts for the management frontend artifact."""

from __future__ import annotations

import re
import subprocess
from collections.abc import Iterator
from pathlib import Path

import pytest

REPO_ROOT = Path(__file__).resolve().parents[2]
MANAGEMENT_DIR = REPO_ROOT / "frontends" / "management"
SRC_DIR = MANAGEMENT_DIR / "src"
SCREENS_DIR = SRC_DIR / "screens"
PALETTE_FILE = REPO_ROOT / "design-tokens" / "palette.css"
BUILD_SCRIPT = MANAGEMENT_DIR / "build.mjs"
SERVE_SCRIPT = MANAGEMENT_DIR / "serve.mjs"
MAIN_MODULE = SRC_DIR / "main.js"
API_ORIGIN = "http://127.0.0.1:8000"

EXPECTED_TOKENS = {
    "--color-primary": "#F5B7A6",
    "--color-secondary": "#A9B88C",
    "--color-dark-anchor": "#3F4A32",
    "--color-neutral": "#FBF6EE",
    "--color-text": "#3A2A20",
    "--color-accent": "#C96F4A",
}

SCREEN_MODULES = (
    "sign-in.js",
    "profile.js",
    "accounts.js",
    "stores.js",
    "employees.js",
    "shifts.js",
    "stock.js",
    "stock-history.js",
    "waste.js",
    "activity.js",
    "orders.js",
)

BANNED_SINKS = (
    "innerHTML",
    "outerHTML",
    "insertAdjacentHTML",
    "document.write",
    "eval",
    "new Function",
    ".style.",
    'setAttribute("style"',
)

ALLOWED_COLOUR_KEYWORDS = ("transparent", "currentColor")

NAMED_COLOURS = (
    "aliceblue",
    "antiquewhite",
    "aqua",
    "aquamarine",
    "azure",
    "beige",
    "bisque",
    "black",
    "blanchedalmond",
    "blue",
    "blueviolet",
    "brown",
    "burlywood",
    "cadetblue",
    "chartreuse",
    "chocolate",
    "coral",
    "cornflowerblue",
    "cornsilk",
    "crimson",
    "cyan",
    "darkblue",
    "darkcyan",
    "darkgoldenrod",
    "darkgray",
    "darkgreen",
    "darkgrey",
    "darkkhaki",
    "darkmagenta",
    "darkolivegreen",
    "darkorange",
    "darkorchid",
    "darkred",
    "darksalmon",
    "darkseagreen",
    "darkslateblue",
    "darkslategray",
    "darkslategrey",
    "darkturquoise",
    "darkviolet",
    "deeppink",
    "deepskyblue",
    "dimgray",
    "dimgrey",
    "dodgerblue",
    "firebrick",
    "floralwhite",
    "forestgreen",
    "fuchsia",
    "gainsboro",
    "ghostwhite",
    "gold",
    "goldenrod",
    "gray",
    "green",
    "greenyellow",
    "grey",
    "honeydew",
    "hotpink",
    "indianred",
    "indigo",
    "ivory",
    "khaki",
    "lavender",
    "lavenderblush",
    "lawngreen",
    "lemonchiffon",
    "lightblue",
    "lightcoral",
    "lightcyan",
    "lightgoldenrodyellow",
    "lightgray",
    "lightgreen",
    "lightgrey",
    "lightpink",
    "lightsalmon",
    "lightseagreen",
    "lightskyblue",
    "lightslategray",
    "lightslategrey",
    "lightsteelblue",
    "lightyellow",
    "lime",
    "limegreen",
    "linen",
    "magenta",
    "maroon",
    "mediumaquamarine",
    "mediumblue",
    "mediumorchid",
    "mediumpurple",
    "mediumseagreen",
    "mediumslateblue",
    "mediumspringgreen",
    "mediumturquoise",
    "mediumvioletred",
    "midnightblue",
    "mintcream",
    "mistyrose",
    "moccasin",
    "navajowhite",
    "navy",
    "oldlace",
    "olive",
    "olivedrab",
    "orange",
    "orangered",
    "orchid",
    "palegoldenrod",
    "palegreen",
    "paleturquoise",
    "palevioletred",
    "papayawhip",
    "peachpuff",
    "peru",
    "pink",
    "plum",
    "powderblue",
    "purple",
    "red",
    "rosybrown",
    "royalblue",
    "saddlebrown",
    "salmon",
    "sandybrown",
    "seagreen",
    "seashell",
    "sienna",
    "silver",
    "skyblue",
    "slateblue",
    "slategray",
    "slategrey",
    "snow",
    "springgreen",
    "steelblue",
    "tan",
    "teal",
    "thistle",
    "tomato",
    "turquoise",
    "violet",
    "wheat",
    "white",
    "whitesmoke",
    "yellow",
    "yellowgreen",
)

COLOUR_LITERAL_PATTERN = re.compile(
    r"#[0-9a-fA-F]{3,8}\b"
    r"|\b(?:rgba?|hsla?)\s*\("
    r"|\b(?:" + "|".join(sorted(NAMED_COLOURS, key=len, reverse=True)) + r")\b",
    re.IGNORECASE,
)

TOKEN_PATTERN = re.compile(r"(--color-[a-z-]+)\s*:\s*(#[0-9A-Fa-f]{6})\s*;")
ASSET_ATTRIBUTE_PATTERN = re.compile(r'(?:href|src)="([^"]*)"')
EXPORT_PATTERN = re.compile(
    r"^export\s+(?:(?P<async>async\s+)?function\s+(?P<function>\w+)\s*\((?P<params>[^)]*)\)"
    r"|(?P<kind>const|let)\s+(?P<variable>\w+))",
)
TEXT_SUFFIXES = {".js", ".css", ".html", ".mjs", ".md", ".json"}


def _read_text(path: Path) -> str:
    """Read one UTF-8 text file.

    :param path: file to read
    :returns: file contents
    """
    return path.read_text(encoding="utf-8")


def _iter_files(root: Path, suffixes: set[str]) -> Iterator[Path]:
    """Yield every file under a directory with one of the given suffixes.

    :param root: directory to walk
    :param suffixes: accepted lower-case file suffixes
    :returns: iterator over matching files in sorted order
    """
    if not root.exists():
        return
    for path in sorted(root.rglob("*")):
        if path.is_file() and path.suffix.lower() in suffixes:
            yield path


def _scan_files(
    root: Path, suffixes: set[str], skip: set[Path] | None = None
) -> list[Path]:
    """Return every scanned text file under a root.

    :param root: directory to walk
    :param suffixes: accepted lower-case file suffixes
    :param skip: resolved paths to leave out
    :returns: list of files to inspect
    """
    excluded = skip or set()
    return [
        path for path in _iter_files(root, suffixes) if path.resolve() not in excluded
    ]


def _source_files() -> list[Path]:
    """Return the management source files covered by the source asserts.

    :returns: list of files under frontends/management/src
    """
    return _scan_files(SRC_DIR, TEXT_SUFFIXES)


def _js_modules() -> list[Path]:
    """Return every management source JavaScript module that must carry JSDoc.

    :returns: list of frontends/management/src/*.js and frontends/management/src/screens/*.js files
    """
    modules: list[Path] = []
    modules.extend(sorted(SRC_DIR.glob("*.js")))
    modules.extend(sorted(SCREENS_DIR.glob("*.js")))
    return modules


def _jsdoc_block_above(lines: list[str], index: int) -> str | None:
    """Return the JSDoc comment block that sits directly above a line.

    :param lines: file lines without line endings
    :param index: zero-based index of the declaration line
    :returns: comment text, or None when no closing JSDoc marker sits above
    """
    cursor = index - 1
    if cursor < 0:
        return None
    previous = lines[cursor].strip()
    if previous.startswith("/**") and previous.endswith("*/"):
        return previous
    if previous != "*/":
        return None
    end = cursor
    while cursor >= 0 and "/**" not in lines[cursor]:
        cursor -= 1
    if cursor < 0:
        return None
    return "\n".join(lines[cursor : end + 1])


def _parameter_names(params: str) -> list[str]:
    """Extract named parameter identifiers from a function parameter list.

    :param params: raw text between the parentheses
    :returns: parameter names in declaration order
    """
    names: list[str] = []
    for raw in params.split(","):
        part = raw.strip()
        if not part:
            continue
        name = part.split("=")[0].strip().lstrip(".")
        if name:
            names.append(name)
    return names


def _has_param_tag(block: str, name: str) -> bool:
    """Check whether a JSDoc block documents one named parameter.

    :param block: JSDoc text
    :param name: parameter name to look for
    :returns: True when a @param tag documents the name
    """
    pattern = re.compile(rf"@param\b[^\n]*\b{re.escape(name)}\b")
    return pattern.search(block) is not None


@pytest.fixture(scope="module")
def built_site(tmp_path_factory: pytest.TempPathFactory) -> Path:
    """Build the management site into a fresh temporary directory.

    :param tmp_path_factory: pytest temporary directory factory
    :returns: path to the built artifact directory
    """
    out_dir = tmp_path_factory.mktemp("management-dist")
    result = subprocess.run(
        [
            "node",
            str(BUILD_SCRIPT),
            "--api-origin",
            API_ORIGIN,
            "--out",
            str(out_dir),
        ],
        cwd=REPO_ROOT,
        capture_output=True,
        text=True,
        check=False,
    )
    assert result.returncode == 0, result.stderr
    return out_dir


def test_canonical_token_file_defines_six_variables() -> None:
    """The canonical palette file defines exactly the six decision 45 variables."""
    text = _read_text(PALETTE_FILE)
    pairs = TOKEN_PATTERN.findall(text)
    tokens = {name: value.upper() for name, value in pairs}
    assert len(pairs) == 6
    assert tokens == EXPECTED_TOKENS
    assert "decision 45" in text.lower()


def test_no_raw_colour_literals(built_site: Path) -> None:
    """Management source and built non-token files hold no raw colour value."""
    scanned = _source_files()
    built_files = _scan_files(
        built_site,
        TEXT_SUFFIXES,
        skip={(built_site / "palette.css").resolve()},
    )
    violations: list[str] = []
    for path in [*scanned, *built_files]:
        for line_number, line in enumerate(_read_text(path).splitlines(), start=1):
            match = COLOUR_LITERAL_PATTERN.search(line)
            if match is not None:
                violations.append(f"{path}:{line_number}: {match.group(0)}")
    assert violations == []


def test_no_banned_html_sinks() -> None:
    """Management source contains none of the banned HTML sinks."""
    violations: list[str] = []
    for path in _source_files():
        text = _read_text(path)
        for sink in BANNED_SINKS:
            if sink in text:
                violations.append(f"{path}: {sink}")
    assert violations == []


def test_every_export_has_jsdoc() -> None:
    """Every export in management source modules carries the required JSDoc tags."""
    violations: list[str] = []
    for module in _js_modules():
        lines = _read_text(module).splitlines()
        found_export = False
        for index, line in enumerate(lines):
            if not line.startswith("export "):
                continue
            found_export = True
            match = EXPORT_PATTERN.match(line)
            if match is None:
                violations.append(f"{module}:{index + 1}: unsupported export form")
                continue
            block = _jsdoc_block_above(lines, index)
            if block is None:
                violations.append(f"{module}:{index + 1}: export without a JSDoc block")
                continue
            if match.group("function") is not None:
                if "@returns" not in block:
                    violations.append(f"{module}:{index + 1}: @returns missing")
                for name in _parameter_names(match.group("params") or ""):
                    if not _has_param_tag(block, name):
                        violations.append(
                            f"{module}:{index + 1}: @param {name} missing"
                        )
            elif "@type" not in block:
                violations.append(f"{module}:{index + 1}: @type missing")
        if not found_export:
            continue
    assert violations == []


def test_shared_validator_imports() -> None:
    """Build, preview server, and runtime main module import the shared validator."""
    for path in (BUILD_SCRIPT, SERVE_SCRIPT, MAIN_MODULE):
        if not path.exists():
            continue
        text = _read_text(path)
        assert "origin.js" in text, f"{path} does not import origin.js"
        assert "isValidApiOrigin" in text, f"{path} does not use isValidApiOrigin"


def test_built_index_asset_order(built_site: Path) -> None:
    """The built index.html references only relative assets in contract order."""
    html = _read_text(built_site / "index.html")
    assets = ASSET_ATTRIBUTE_PATTERN.findall(html)
    assert assets == [
        "./palette.css",
        "./styles.css",
        "./config.js",
        "./main.js",
    ]
    assert all(asset.startswith("./") for asset in assets)
    assert all("//" not in asset for asset in assets)
    assert "__MANAGEMENT_CSP__" not in html


def test_built_artifact_file_list(built_site: Path) -> None:
    """The built artifact holds exactly the contract file list."""
    required = [
        SRC_DIR / "styles.css",
        SRC_DIR / "main.js",
        *(SCREENS_DIR / name for name in SCREEN_MODULES),
    ]
    if not all(path.exists() for path in required):
        pytest.skip("Screen modules and styles.css are not all present yet")

    expected = {"index.html", "styles.css", "palette.css", "config.js", "main.js"}
    expected |= {path.name for path in SRC_DIR.glob("*.js")}
    expected |= {f"screens/{path.name}" for path in SCREENS_DIR.glob("*.js")}
    actual = {
        path.relative_to(built_site).as_posix()
        for path in built_site.rglob("*")
        if path.is_file()
    }
    assert actual == expected
    for forbidden in ("package.json", "package-lock.json", "DEPLOY.md"):
        assert forbidden not in actual
    assert not any(
        name.endswith(".spec.js") or name.startswith("test_") for name in actual
    )


def test_build_references_no_shop_or_cafe_source() -> None:
    """The management build references no shop or 3d-cafe source file."""
    for path in [BUILD_SCRIPT, SERVE_SCRIPT, *_source_files()]:
        text = _read_text(path)
        assert "3d-cafe" not in text, path
        assert "apps/shop" not in text, path
