"""The course tool `uv run get`: what it writes, what it keeps, and how it signs in."""

from __future__ import annotations

import io
import threading
import zipfile
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path

import pytest

from simproject import get


def make_zip(files: dict[str, bytes]) -> bytes:
    buffer = io.BytesIO()
    with zipfile.ZipFile(buffer, "w") as archive:
        for name, data in files.items():
            archive.writestr(name, data)
    return buffer.getvalue()


def test_only_paths_under_course_are_written(tmp_path: Path) -> None:
    data = make_zip(
        {
            "course/modules/M04_x/code/a.py": b"a",
            "../evil.py": b"x",
            "/etc/x": b"x",
            "other/b.py": b"b",
        }
    )
    report = get.unpack(data, tmp_path, {})
    assert report["new"] == ["course/modules/M04_x/code/a.py"]
    assert sorted(report["refused"]) == ["../evil.py", "/etc/x", "other/b.py"]
    assert not (tmp_path.parent / "evil.py").exists() and not (tmp_path / "other").exists()


def test_an_edited_file_is_kept_and_an_untouched_one_updated(tmp_path: Path) -> None:
    manifest: dict[str, str] = {}
    get.unpack(make_zip({"course/a_start.py": b"v1", "course/b.py": b"v1"}), tmp_path, manifest)
    (tmp_path / "course/a_start.py").write_bytes(b"my work")
    report = get.unpack(
        make_zip({"course/a_start.py": b"v2", "course/b.py": b"v2"}), tmp_path, manifest
    )
    assert report["kept"] == ["course/a_start.py"] and report["updated"] == ["course/b.py"]
    assert (tmp_path / "course/a_start.py").read_bytes() == b"my work"
    assert (tmp_path / "course/b.py").read_bytes() == b"v2"
    report = get.unpack(make_zip({"course/a_start.py": b"v2"}), tmp_path, manifest, force=True)
    assert (
        report["updated"] == ["course/a_start.py"]
        and (tmp_path / "course/a_start.py").read_bytes() == b"v2"
    )


class FakeSite(BaseHTTPRequestHandler):
    """/unlock accepts the class code "open" (and the instructor's "teach"); /code/M04.zip needs
    the cookie; nothing else is released. The instructor's cookie with ?all=1 also gets an
    unreleased file."""

    def do_POST(self) -> None:  # noqa: N802
        body = self.rfile.read(int(self.headers["Content-Length"])).decode()
        if body == "code=open":
            self.send_response(303)
            self.send_header("Set-Cookie", "student_auth=abc.def; Max-Age=60; HttpOnly")
        elif body == "code=teach":
            self.send_response(303)
            self.send_header("Set-Cookie", "deck_auth=ins.tok; Max-Age=60; HttpOnly")
        else:
            self.send_response(401)
        self.send_header("Location", "/")
        self.end_headers()

    def do_GET(self) -> None:  # noqa: N802
        if self.headers.get("Cookie") == "deck_auth=ins.tok" and self.path == "/code/M04.zip?all=1":
            data = make_zip({"course/modules/M04_x/code/l09_start.py": b"print(1)\n",
                             "course/modules/M04_x/code/l10_start.py": b"print(2)\n"})
            self.send_response(200)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        if self.headers.get("Cookie") != "student_auth=abc.def":
            self.send_response(401)
            self.end_headers()
            return
        if self.path == "/code/M04.zip":
            data = make_zip({"course/modules/M04_x/code/l09_start.py": b"print(1)\n"})
            self.send_response(200)
            self.send_header("Content-Length", str(len(data)))
            self.end_headers()
            self.wfile.write(data)
            return
        self.send_response(404)
        self.end_headers()

    def log_message(self, *args: object) -> None:
        pass


@pytest.fixture()
def site(monkeypatch: pytest.MonkeyPatch, tmp_path: Path) -> str:
    server = HTTPServer(("127.0.0.1", 0), FakeSite)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f"http://127.0.0.1:{server.server_port}"
    monkeypatch.setenv("COURSE_SITE", url)
    monkeypatch.chdir(tmp_path)
    yield url
    server.shutdown()


def test_sign_in_download_and_reuse_the_session(
    site: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("COURSE_PASSCODE", "open")
    assert get.main(["M04", "M05"]) == 0
    out = capsys.readouterr().out
    assert "M04: 1 new" in out and "M05: nothing released yet" in out
    assert (tmp_path / "course/modules/M04_x/code/l09_start.py").read_text() == "print(1)\n"
    assert (tmp_path / ".course/session").read_text() == "abc.def"
    assert (tmp_path / ".course/.gitignore").read_text() == "*\n"
    monkeypatch.delenv("COURSE_PASSCODE")  # the saved session is enough now
    assert get.main(["M04"]) == 0 and "1 unchanged" in capsys.readouterr().out


def test_a_wrong_passcode_stops_with_a_message(
    site: str, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    monkeypatch.setenv("COURSE_PASSCODE", "wrong")
    assert get.main(["M04"]) == 1
    assert "not accepted" in capsys.readouterr().err


def test_unknown_module_is_refused() -> None:
    with pytest.raises(SystemExit):
        get.main(["M99"])


def test_the_instructor_gets_every_file_with_the_instructor_passcode(
    site: str, tmp_path: Path, monkeypatch: pytest.MonkeyPatch, capsys: pytest.CaptureFixture[str]
) -> None:
    """Same tool, same paths; signed in on the instructor site, kept in its own session file."""
    monkeypatch.setenv("COURSE_INSTRUCTOR_SITE", site)
    monkeypatch.setenv("COURSE_INSTRUCTOR_PASSCODE", "teach")
    assert get.main(["--instructor", "M04"]) == 0
    assert "M04: 2 new" in capsys.readouterr().out
    assert (tmp_path / "course/modules/M04_x/code/l10_start.py").read_text() == "print(2)\n"
    assert (tmp_path / ".course/session-instructor").read_text() == "ins.tok"
    assert not (tmp_path / ".course/session").exists()
    # the class passcode is not the instructor's
    monkeypatch.setenv("COURSE_INSTRUCTOR_PASSCODE", "open")
    (tmp_path / ".course/session-instructor").unlink()
    assert get.main(["--instructor", "M04"]) == 1
