"""Replay historic releases and the versioned entry point across a Pages rollback."""
import subprocess
from functools import lru_cache
from pathlib import Path
from urllib.parse import urljoin, urlsplit

from playwright.sync_api import expect

from planner_browser import PlannerBrowserTest, add

REPO = Path(__file__).resolve().parents[2]
V11 = "e0870533291a3793a962c815c99a624b99dbfbb7"
# Exact counterthyme/index.html blob at the releases/counterthyme/v1.1.4 checkpoint.
V114_DOCUMENT = "6134c3c61be3e1d96d9f3eaa849d8d2f62d1b04d"
V120_DOCUMENT = "72983f2c385d114687b5f1e8c216dadea49bfd08"


@lru_cache
def published_file(filename):
    return subprocess.check_output(
        ["git", "show", f"{V11}:supper-club/{filename}"], cwd=REPO
    )


class RollbackTest(PlannerBrowserTest):
    def load_versions(self, *, old_html, old_assets):
        # Replay the document bytes a returning browser may hold. Playwright
        # routing disables HTTP caching, so every script is requested afresh.
        fetched_scripts = []
        def release_files(route):
            request = route.request
            name = urlsplit(request.url).path.removeprefix("/supper-club/")
            if request.resource_type == "document":
                document = published_file("index.html") if old_html else subprocess.check_output(
                    ["git", "cat-file", "blob", V114_DOCUMENT], cwd=REPO)
                route.fulfill(content_type="text/html", body=document)
                return
            if request.resource_type == "script":
                fetched_scripts.append(request.url)
                if old_assets:
                    route.fulfill(content_type="text/javascript", body=published_file(name))
                    return
            if request.resource_type == "stylesheet" and old_assets:
                route.fulfill(content_type="text/css", body=published_file(name))
                return
            route.continue_()

        self.page.route("**/*", release_files)
        try:
            self.page.goto(urljoin(self.url, "/supper-club/") if old_html else self.url)
        finally:
            self.page.unroute("**/*", release_files)
        script_url = self.page.locator("script[src]").evaluate("s => s.src")
        self.assertEqual(fetched_scripts, [script_url])
        for selector in ("#serve", "#dish", "#minutes", ".add-dish"):
            expect(self.page.locator(selector)).to_be_enabled()
        expect(self.page.get_by_role("status")).not_to_contain_text("Loading")

    def change_time(self, time):
        self.page.locator("#serve").fill(time)
        self.page.locator("#serve").press("Tab")
        expect(self.page.locator("#serve-clock")).to_have_text(time)

    def remove(self, name):
        self.page.get_by_role("button", name=f"Remove {name}", exact=True).click()
        expect(self.page.locator("#order strong").get_by_text(name, exact=True)).to_have_count(0)

    def test_upgrade_and_rollback_with_retained_meal(self):
        self.load_versions(old_html=True, old_assets=True)
        add(self.page, "Soup", 20)
        self.change_time("18:00")

        self.load_versions(old_html=True, old_assets=False)
        expect(self.page.locator("#order time")).to_have_text(["17:40"])
        add(self.page, "Rice", 15)
        self.remove("Soup")

        self.load_versions(old_html=False, old_assets=False)
        expect(self.page.locator("#order strong")).to_have_text(["Rice"])
        add(self.page, "Gravy", 5)
        self.page.get_by_role("button", name="Edit Gravy").click()
        self.page.locator("#edit-notes").fill("Stir before serving.")
        self.page.get_by_role("button", name="Save changes").click()
        expect(self.page.locator(".dish-notes")).to_have_text("Stir before serving.")
        self.change_time("12:00")

        self.load_versions(old_html=False, old_assets=True)
        expect(self.page.locator("#reset-meal")).to_be_hidden()
        expect(self.page.locator(".edit")).to_have_count(0)
        expect(self.page.locator("#order time")).to_have_text(["11:45", "11:55"])
        self.remove("Rice")
        add(self.page, "Peas", 7)
        self.change_time("12:30")

        for old in (True, False):
            self.load_versions(old_html=old, old_assets=old)
            expect(self.page.locator("#order strong")).to_have_text(["Peas", "Gravy"])
            expect(self.page.locator("#order time")).to_have_text(["12:23", "12:25"])
        expect(self.page.locator(".dish-notes")).to_have_text("Stir before serving.")

    def test_new_document_starts_with_rollback_assets_in_empty_profile(self):
        self.load_versions(old_html=False, old_assets=True)
        expect(self.page.locator("#empty")).to_be_visible()
        add(self.page, "Beans", 15)
        self.change_time("16:30")
        expect(self.page.locator("#order time")).to_have_text(["16:15"])
        self.remove("Beans")
        expect(self.page.locator("#empty")).to_be_visible()

    def test_recovery_guidance_survives_missing_script(self):
        add(self.page, "Roast", 45)
        failed = []
        def block_script(route):
            failed.append(route.request.url)
            route.abort()

        self.page.route("**/app.js*", block_script)
        self.page.reload()
        self.assertEqual(len(failed), 1)
        for selector in ("#serve", "#dish", "#minutes", ".add-dish"):
            expect(self.page.locator(selector)).to_be_disabled()
        expect(self.page.get_by_role("status")).to_contain_text("enable JavaScript and reload")
        self.page.unroute("**/app.js*", block_script)
        self.load_versions(old_html=False, old_assets=True)
        expect(self.page.locator("#order strong")).to_have_text(["Roast"])

    def test_rollback_preserves_storage_warning_and_document_policy(self):
        self.page.add_init_script("""Object.defineProperty(window, 'localStorage', {
            get() { throw new DOMException('Storage unavailable', 'SecurityError') }
        })""")
        self.load_versions(old_html=False, old_assets=True)
        expect(self.page.get_by_role("status")).to_contain_text("storage is unavailable")
        # Only the embedded startup helper is authorized by the document's CSP.
        blocked = self.page.evaluate("""() => new Promise(resolve => {
            document.addEventListener('securitypolicyviolation', e => resolve(e.blockedURI), {once:true});
            const script = document.createElement('script');
            script.textContent = 'window.unlistedScriptRan = true';
            document.head.appendChild(script);
            if (window.unlistedScriptRan) resolve('executed');
        })""")
        self.assertEqual(blocked, "inline")

    def test_current_release_can_switch_back_and_forward_at_the_same_address(self):
        add(self.page, "Soup", 90)
        self.page.get_by_role("button", name="Edit Soup").click()
        self.page.locator("#edit-notes").fill("Stir before serving.")
        self.page.locator("#rest-minutes").fill("15")
        self.page.get_by_role("button", name="Save changes").click()
        expect(self.page.locator("#order small")).to_have_text(["1h 30m", "15m"])
        self.load_versions(old_html=False, old_assets=False)
        expect(self.page.locator("#load-preset")).to_have_count(0)
        expect(self.page.locator("#order small")).to_have_text("90 min")
        expect(self.page.locator(".dish-notes")).to_have_text("Stir before serving.")
        add(self.page, "Peas", 5)
        self.page.reload()
        expect(self.page.locator("#load-preset")).to_be_enabled()
        expect(self.page.locator("#order small")).to_have_text(["1h 30m", "15m", "5m"])
        expect(self.page.locator(".rest-row strong")).to_have_text("Rest Soup")
        expect(self.page.locator(".dish-notes")).to_have_text("Stir before serving.")

    def test_v120_write_then_roll_forward_keeps_ticks_only_for_surviving_dishes(self):
        page = self.page
        add(page, "Pie", 40)
        add(page, "Peas", 10)
        page.get_by_role("button", name="Edit Pie").click()
        page.locator("#edit-steps summary").click()
        page.get_by_role("button", name="Add step").click()
        page.get_by_label("Action", exact=True).fill("Slice")
        page.get_by_label("When", exact=True).select_option("serve")
        page.get_by_role("button", name="Save changes").click()
        page.get_by_role("checkbox", name="Pie, Slice").check()
        expect(page.locator("#notice")).to_contain_text("checked.")
        page.get_by_role("checkbox", name="Start cooking Peas").check()
        expect(page.locator("#notice")).to_contain_text("Start cooking Peas checked.")

        previous_html = subprocess.check_output(["git", "cat-file", "blob", V120_DOCUMENT], cwd=REPO)
        page.route(self.url, lambda route: route.fulfill(content_type="text/html", body=previous_html))
        page.reload()
        expect(page.locator("#order .done-toggle")).to_have_count(0)
        self.change_time("17:00")
        self.remove("Peas")
        add(page, "Peas", 5)
        page.unroute(self.url)
        page.reload()
        expect(page.locator("#serve-clock")).to_have_text("17:00")
        expect(page.get_by_role("checkbox", name="Pie, Slice")).to_be_checked()
        expect(page.get_by_role("checkbox", name="Start cooking Peas")).not_to_be_checked()
        expect(page.locator(".step-row time")).to_have_text("17:00")
