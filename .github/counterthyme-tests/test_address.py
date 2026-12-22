"""Returning cooks can use their bookmarks and installed planner after the rebrand."""
from urllib.parse import urljoin

from playwright.sync_api import expect

from planner_browser import KEY, PlannerBrowserTest


class PlannerAddressTest(PlannerBrowserTest):
    def test_old_bookmark_opens_the_same_meal_at_the_branded_address(self):
        old_url = urljoin(self.url, "/supper-club/")
        self.page.evaluate("""key => localStorage.setItem(key, JSON.stringify({
            serve: '17:00', items: [{ name: 'Toast', duration: 5, notes: 'Butter both slices.' }]
        }))""", KEY)
        self.page.goto(old_url + "?source=bookmark#order")
        expect(self.page).to_have_url(self.url + "?source=bookmark#order")
        expect(self.page.locator("#serve")).to_have_value("17:00")
        expect(self.page.locator(".dish-notes")).to_have_text("Butter both slices.")
        expect(self.page.locator("#order time")).to_have_text("16:55")

        manifest_url = self.page.locator('link[rel="manifest"]').evaluate("link => link.href")
        manifest = self.context.request.get(manifest_url).json()
        self.assertEqual(urljoin(manifest_url, manifest["id"]), old_url)
        self.assertEqual(urljoin(manifest_url, manifest["start_url"]), self.url)
        self.assertEqual(urljoin(manifest_url, manifest["scope"]), self.url)

    def test_old_address_forwards_without_javascript(self):
        context = self.browser.new_context(java_script_enabled=False)
        self.addCleanup(context.close)
        page = context.new_page()
        page.goto(urljoin(self.url, "/supper-club/index.html"))
        expect(page).to_have_url(self.url)
        expect(page.locator("#startup-help")).to_be_visible()
        expect(page.locator("#current-clock")).to_be_hidden()
