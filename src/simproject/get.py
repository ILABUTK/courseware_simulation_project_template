"""Download the course's lecture code into this project: `uv run get M04` (a course tool; keep it).

    uv run get M04          one module (the code released so far)
    uv run get M03 M04      several
    uv run get              every module released so far
    uv run get M04 --force  also replace files you have changed
    uv run get --instructor the instructor's workspace: every file students will get this
                            term, released or not (instructor passcode)

Files land at the same paths as in the course: course/modules/<module>/code/... Run them
from the project folder, e.g. `uv run python course/modules/M04_python_tools/code/<file>.py`
and `uv run pytest course/modules/M04_python_tools/code`.

A file you have edited is never overwritten (unless --force): the tool remembers what it
downloaded in .course/manifest.json and only replaces files that are still as it left them.
Write your own code in work/, not in course/.

The student site asks for the class passcode once (it is on Canvas); the sign-in is kept in
.course/session, which git ignores. COURSE_SITE sets another site; COURSE_PASSCODE skips
the question. With --instructor it signs in on the instructor site instead (COURSE_INSTRUCTOR_SITE,
default: the student site's address with "instructor" for "student"; COURSE_INSTRUCTOR_PASSCODE),
kept in .course/session-instructor: the same files, at the same paths, before students get them.
"""

from __future__ import annotations

import argparse
import getpass
import hashlib
import io
import json
import os
import sys
import urllib.error
import urllib.parse
import urllib.request
import zipfile
from pathlib import Path, PurePosixPath

SITE = "https://student.s2027.simulation.hitslab.app"
MODULES = [f"M{n:02d}" for n in range(0, 13)]  # M00: the appendix companions
STATE = Path(".course")
COOKIE = "student_auth"
INSTRUCTOR_COOKIE = "deck_auth"


class SignInError(Exception):
    """The site refused the passcode, or could not be reached."""


def _site() -> str:
    return os.environ.get("COURSE_SITE", SITE).rstrip("/")


def _instructor_site(site: str) -> str:
    default = site.replace("://student.", "://instructor.", 1)
    return os.environ.get("COURSE_INSTRUCTOR_SITE", default).rstrip("/")


class _NoRedirect(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, *args, **kwargs):  # keep the 303 and its Set-Cookie
        return None


def sign_in(site: str, passcode: str, cookie_name: str = COOKIE) -> str:
    """POST the passcode; return the session cookie value."""
    body = urllib.parse.urlencode({"code": passcode}).encode()
    request = urllib.request.Request(
        f"{site}/unlock",
        data=body,
        method="POST",
        headers={"Content-Type": "application/x-www-form-urlencoded"},
    )
    opener = urllib.request.build_opener(_NoRedirect)
    try:
        response = opener.open(request, timeout=30)
        headers = response.headers
    except urllib.error.HTTPError as e:
        if e.code != 303:
            raise SignInError("the passcode was not accepted") from e
        headers = e.headers
    except urllib.error.URLError as e:
        raise SignInError(f"cannot reach {site} ({e.reason})") from e
    for value in headers.get_all("Set-Cookie") or []:
        name, _, rest = value.partition("=")
        if name.strip() == cookie_name and rest.split(";", 1)[0]:
            return rest.split(";", 1)[0]
    raise SignInError("the passcode was not accepted")


def fetch(site: str, module: str, cookie: str, instructor: bool = False) -> bytes | None:
    """The module's zip, or None if nothing is released yet (with instructor: nothing at all).

    Raises PermissionError when signed out.
    """
    query, name = ("?all=1", INSTRUCTOR_COOKIE) if instructor else ("", COOKIE)
    request = urllib.request.Request(
        f"{site}/code/{module}.zip{query}", headers={"Cookie": f"{name}={cookie}"}
    )
    try:
        with urllib.request.urlopen(request, timeout=60) as response:
            return response.read()
    except urllib.error.HTTPError as e:
        if e.code == 401:
            raise PermissionError from e
        if e.code == 404:
            return None
        raise


def _sha(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()


def safe_path(name: str) -> PurePosixPath | None:
    """A zip entry as a path under course/, or None for anything else."""
    path = PurePosixPath(name)
    if (
        path.is_absolute()
        or ".." in path.parts
        or not path.parts
        or path.parts[0] != "course"
        or name.endswith("/")
    ):
        return None
    return path


def unpack(
    data: bytes, root: Path, manifest: dict[str, str], force: bool = False
) -> dict[str, list[str]]:
    """Write the zip's files under root.

    Returns the paths: new, updated, unchanged, kept (edited by you) and refused.
    """
    report: dict[str, list[str]] = {
        "new": [],
        "updated": [],
        "unchanged": [],
        "kept": [],
        "refused": [],
    }
    with zipfile.ZipFile(io.BytesIO(data)) as archive:
        for info in archive.infolist():
            path = safe_path(info.filename)
            if path is None:
                if not info.filename.endswith("/"):
                    report["refused"].append(info.filename)
                continue
            content = archive.read(info)
            target = root / Path(*path.parts)
            key = path.as_posix()
            if not target.exists():
                report["new"].append(key)
            else:
                local = _sha(target.read_bytes())
                if local == _sha(content):
                    report["unchanged"].append(key)
                    manifest[key] = local
                    continue
                if local != manifest.get(key) and not force:
                    report["kept"].append(key)
                    continue
                report["updated"].append(key)
            target.parent.mkdir(parents=True, exist_ok=True)
            target.write_bytes(content)
            manifest[key] = _sha(content)
    return report


def _load(path: Path) -> dict[str, str]:
    try:
        return json.loads(path.read_text(encoding="utf-8"))
    except (OSError, ValueError):
        return {}


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(
        prog="uv run get", description="Download the course's lecture code."
    )
    parser.add_argument(
        "modules", nargs="*", help="modules such as M04 (default: all released so far)"
    )
    parser.add_argument("--force", action="store_true", help="also replace files you have changed")
    parser.add_argument(
        "--instructor",
        action="store_true",
        help="every file of the term, released or not (instructor passcode)",
    )
    args = parser.parse_args(argv)
    modules = [m.upper() for m in args.modules] or MODULES
    if bad := [m for m in modules if m not in MODULES]:
        parser.error(f"unknown module {', '.join(bad)} (M00 to M12)")

    root, site = Path.cwd(), _site()
    STATE.mkdir(exist_ok=True)
    (STATE / ".gitignore").write_text("*\n", encoding="utf-8")
    session = STATE / ("session-instructor" if args.instructor else "session")
    manifest_file = STATE / "manifest.json"
    manifest = _load(manifest_file)
    cookie = session.read_text(encoding="utf-8").strip() if session.exists() else ""

    got_any = False
    for module in modules:
        for attempt in range(2):
            if not cookie:
                if args.instructor:
                    where = _instructor_site(site)
                    passcode = os.environ.get("COURSE_INSTRUCTOR_PASSCODE") or getpass.getpass(
                        f"Instructor passcode for {where}: "
                    )
                else:
                    where = site
                    passcode = os.environ.get("COURSE_PASSCODE") or getpass.getpass(
                        f"Class passcode for {site}: "
                    )
                try:
                    cookie = sign_in(
                        where, passcode, INSTRUCTOR_COOKIE if args.instructor else COOKIE
                    )
                except SignInError as e:
                    print(f"get: {e}", file=sys.stderr)
                    return 1
                session.write_text(cookie, encoding="utf-8")
            try:
                data = fetch(site, module, cookie, instructor=args.instructor)
                break
            except PermissionError:
                cookie = ""  # the sign-in expired: ask again once
                if attempt:
                    print("get: the site refused the sign-in", file=sys.stderr)
                    return 1
        if data is None:
            if args.modules:
                print(f"{module}: nothing released yet")
            continue
        got_any = True
        report = unpack(data, root, manifest, force=args.force)
        print(
            f"{module}: {len(report['new'])} new, {len(report['updated'])} updated, "
            f"{len(report['unchanged'])} unchanged"
        )
        for key in report["new"] + report["updated"]:
            print(f"   {key}")
        for key in report["kept"]:
            print(
                f"   kept your edited {key} (the course has another version: --force takes it)"
            )
        for key in report["refused"]:
            print(f"   refused {key}: not under course/", file=sys.stderr)
    manifest_file.write_text(json.dumps(manifest, indent=1, sort_keys=True), encoding="utf-8")
    if not got_any and not args.modules:
        print("Nothing released yet.")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
