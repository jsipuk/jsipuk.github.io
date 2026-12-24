"""The planner lives at counterthyme.com and the old jsip.uk pages lead there."""
from pathlib import Path
from urllib.parse import urljoin

from playwright.sync_api import expect

from planner_browser import PlannerBrowserTest

REPO = Path(__file__).resolve().parents[2]
HOME = "https://counterthyme.com/"


class PlannerAddressTest(PlannerBrowserTest):
    def test_installed_planner_opens_at_the_top_of_the_domain(self):
        self.assertEqual(self.page.locator('link[rel="canonical"]').evaluate("link => link.href"), HOME)
        manifest_url = self.page.locator('link[rel="manifest"]').evaluate("link => link.href")
        manifest = self.context.request.get(manifest_url).json()
        for field in ("id", "start_url", "scope"):
            self.assertEqual(urljoin(manifest_url, manifest[field]), self.url)
        for icon in manifest["icons"]:
            self.assertEqual(self.context.request.get(urljoin(manifest_url, icon["src"])).status, 200)

    def test_old_addresses_forward_with_and_without_javascript(self):
        for javascript in (True, False):
            for folder in ("counterthyme", "supper-club"):
                with self.subTest(folder=folder, javascript=javascript):
                    context = self.browser.new_context(java_script_enabled=javascript)
                    try:
                        old = f"https://jsip.uk/{folder}/"
                        body = (REPO / folder / "index.html").read_text()
                        context.route(old, lambda route: route.fulfill(content_type="text/html", body=body))
                        context.route(HOME, lambda route: route.fulfill(content_type="text/html", body="Planner"))
                        page = context.new_page()
                        page.goto(old)
                        expect(page).to_have_url(HOME)
                    finally:
                        context.close()
