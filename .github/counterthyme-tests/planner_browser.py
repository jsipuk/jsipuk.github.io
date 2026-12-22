"""Loopback-only fixtures shared by CounterThyme's browser regressions."""
import os
import shutil
import unittest
from contextlib import contextmanager
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from tempfile import TemporaryDirectory
from threading import Thread

from playwright.sync_api import expect, sync_playwright

KEY = "supper-club-plan-v1"
APP_DIR = Path(__file__).resolve().parents[2] / "counterthyme"


class PlannerFiles(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


@contextmanager
def local_browser():
    root = Path(os.getenv("PLANNER_DIR", APP_DIR)).resolve()
    if not (root / "index.html").is_file():
        raise ValueError(f"Missing planner index.html in {root}")
    # Serve only the public planner paths. Historical standalone releases
    # supplied through PLANNER_DIR still run at their original address.
    with TemporaryDirectory() as staging:
        branded = root.parent / "counterthyme"
        if root.name in ("counterthyme", "supper-club") and (branded / "index.html").is_file():
            paths = {"counterthyme": branded, "supper-club": root.parent / "supper-club"}
            start = "counterthyme"
        else:
            paths = {"supper-club": root}
            start = "supper-club"
        for name, source in paths.items():
            (Path(staging) / name).symlink_to(source, target_is_directory=True)
        with serve_planner(staging, start) as fixture:
            yield fixture


@contextmanager
def serve_planner(staging, start):
    with ThreadingHTTPServer(("127.0.0.1", 0), partial(PlannerFiles, directory=staging)) as server:
        thread = Thread(target=server.serve_forever, daemon=True)
        thread.start()
        try:
            with sync_playwright() as playwright:
                executable = os.getenv("CHROMIUM_EXECUTABLE") or shutil.which("chromium")
                with playwright.chromium.launch(executable_path=executable) as browser:
                    yield browser, f"http://127.0.0.1:{server.server_port}/{start}/"
        finally:
            server.shutdown()
            thread.join()


class PlannerBrowserTest(unittest.TestCase):
    @classmethod
    def setUpClass(cls):
        fixture = local_browser()
        cls.browser, cls.url = fixture.__enter__()
        cls.addClassCleanup(fixture.__exit__, None, None, None)

    def setUp(self):
        self.context = self.browser.new_context(locale="en-GB")
        self.addCleanup(self.context.close)
        self.page = self.context.new_page()
        self.errors = []
        self.page.on("pageerror", lambda error: self.errors.append(str(error)))
        self.page.on("response", self.record_http_error)
        self.page.goto(self.url)

    def record_http_error(self, response):
        if response.status >= 400:
            self.errors.append(f"{response.status} {response.url}")

    def tearDown(self):
        self.assertEqual(self.errors, [])


def add(page, name, minutes=10):
    matching_rows = page.locator("#order strong").get_by_text(name, exact=True)
    previous_count = matching_rows.count()
    page.locator("#dish").fill(name)
    page.locator("#minutes").fill(str(minutes))
    page.locator(".add-dish").click()
    expect(matching_rows).to_have_count(previous_count + 1)


def dishes(page):
    return page.locator("#order strong").all_text_contents()


def hold_lock(page):
    page.evaluate("""key => new Promise(acquired => {
        navigator.locks.request(key, () => new Promise(release => {
            window.releaseLock = release;
            acquired();
        }));
    })""", KEY)
