"""Counts stay anonymous, respect the cook's choice and never break the planner."""
import json
from mimetypes import guess_type
from urllib.parse import urlsplit

from playwright.sync_api import expect

from planner_browser import APP_DIR, PlannerBrowserTest, add

HOME = "https://counterthyme.com/"
BEACON = "https://static.cloudflareinsights.com/beacon.min.js"
REPORT = "https://cloudflareinsights.com/cdn-cgi/rum"


class PrivacyTest(PlannerBrowserTest):
    def open_live(self, context=None, injected=""):
        """Open the files as counterthyme.com, recording what would leave the browser."""
        context = context or self.browser.new_context(locale="en-GB")
        self.addCleanup(context.close)
        self.sent, self.beacons, self.reports = [], [], []

        def respond(route):
            request = route.request
            if request.url == BEACON:
                self.beacons.append(request.url)
                route.fulfill(content_type="text/javascript", body=f"""
                    window.report = () => fetch('{REPORT}', {{ method: 'POST', body: 'visit' }})
                        .then(() => 'sent', () => 'blocked');""", headers={"Access-Control-Allow-Origin": "*"})
            elif request.url == REPORT:
                self.reports.append(request.post_data)
                route.fulfill(status=204, headers={"Access-Control-Allow-Origin": "*"})
            elif request.url == HOME + "api/events":
                self.sent.append(request.post_data)
                route.fulfill(status=204)
            elif request.url.startswith(HOME):
                file = APP_DIR / (urlsplit(request.url).path.lstrip("/") or "index.html")
                body = file.read_bytes()
                if file.name == "index.html":
                    body = body.replace(b"</body>", injected.encode() + b"</body>")
                route.fulfill(body=body, content_type=guess_type(file)[0] or "application/octet-stream")
            else:
                raise AssertionError(f"Unexpected request to {request.url}")

        context.route("**/*", respond)
        page = context.new_page()
        page.on("pageerror", lambda error: self.errors.append(str(error)))
        page.goto(HOME)
        expect(page.locator("#dish")).to_be_enabled()
        return page

    def names(self):
        return [json.loads(body)["name"] for body in self.sent]

    def test_counts_name_the_action_and_nothing_about_the_meal(self):
        page = self.open_live()
        page.wait_for_function("'report' in window")
        token = page.locator("script[data-counts]").evaluate("s => JSON.parse(s.dataset.cfBeacon).token")
        self.assertRegex(token, r"^[0-9a-f]{32}$")
        self.assertEqual(page.evaluate("report()"), "sent")

        add(page, "Secret stew", 40)
        add(page, "Peas", 10)
        for name in ("Start cooking Secret stew", "Start cooking Peas"):
            page.get_by_role("checkbox", name=name).check()
            expect(page.locator("#notice")).to_contain_text(name + " checked.")
        page.locator("#load-preset").click()
        page.get_by_role("checkbox", name="Roast turkey", exact=True).uncheck()
        page.locator('input[name="mode"][value="append"]').check()
        page.locator("#confirm-timings").check()
        page.get_by_role("button", name="Load dishes").click()
        expect(page.locator("#preset-dialog")).to_be_hidden()

        self.assertEqual(self.names(), [
            "meal_started", "dish_added", "dish_added", "cooking_started", "preset_loaded"])
        for body in self.sent:
            self.assertEqual(list(json.loads(body)), ["name"])

    def test_turning_counts_off_works_at_once_and_is_remembered(self):
        page = self.open_live()
        page.wait_for_function("'report' in window")
        page.locator("#privacy summary").click()
        choice = page.get_by_role("checkbox", name="Allow anonymous counts")
        expect(choice).to_be_checked()
        choice.uncheck()
        expect(page.locator("#analytics-status")).to_have_text("Anonymous counts are off.")
        self.assertEqual(page.evaluate("report()"), "blocked")
        add(page, "Rice", 12)

        self.beacons.clear()
        page.reload()
        expect(page.locator("#order strong")).to_have_text(["Rice"])
        add(page, "Peas", 5)
        self.assertEqual((self.sent, self.beacons, self.reports), ([], [], []))

        page.locator("#privacy summary").click()
        choice.check()
        expect(page.locator("#analytics-status")).to_have_text("Anonymous counts are on.")
        add(page, "Gravy", 5)
        self.assertEqual(self.names(), ["dish_added"])

    def test_beacon_injected_by_cloudflare_is_blocked_and_ours_still_loads(self):
        # An injected beacon would ignore the cook's choice, so the page policy refuses it.
        page = self.open_live(injected=f"""<script type="module" src="{BEACON}/v1" data-cf-beacon='{{}}'></script>""")
        page.wait_for_function("'report' in window")
        self.assertEqual(self.beacons, [BEACON])

    def test_contact_link_is_in_the_privacy_panel(self):
        contact = self.page.get_by_role("link", name="Questions or feedback")
        expect(contact).to_be_hidden()
        self.page.locator("#privacy summary").click()
        expect(contact).to_be_visible()
        expect(contact).to_have_attribute("href", "mailto:hello@counterthyme.com")

    def test_tip_link_opens_beside_the_plan_and_loads_nothing_until_used(self):
        requests = []
        self.page.on("request", lambda request: requests.append(request.url))
        self.page.reload()
        add(self.page, "Rice", 12)
        self.assertEqual([url for url in requests if "ko-fi.com" in url], [])
        self.context.route("https://ko-fi.com/**", lambda route: route.fulfill(body="Ko-fi"))
        with self.context.expect_page() as opened:
            self.page.get_by_role("link", name="Buy me one on Ko-fi").click()
        opened.value.wait_for_url("https://ko-fi.com/R3B72CGZL7")
        expect(self.page.locator("#order strong")).to_have_text(["Rice"])

    def test_browser_privacy_signal_keeps_counts_off(self):
        context = self.browser.new_context(locale="en-GB")
        context.add_init_script("Object.defineProperty(navigator, 'globalPrivacyControl', { value: true })")
        page = self.open_live(context)
        add(page, "Rice", 12)
        page.locator("#privacy summary").click()
        expect(page.get_by_role("checkbox", name="Allow anonymous counts")).to_be_disabled()
        expect(page.locator("#analytics-status")).to_contain_text("counts stay off")
        self.assertEqual((self.sent, self.beacons), ([], []))

    def test_counts_stay_off_when_the_choice_cannot_be_stored(self):
        context = self.browser.new_context(locale="en-GB")
        context.add_init_script("""Object.defineProperty(window, 'localStorage', {
            get() { throw new DOMException('Storage unavailable', 'SecurityError') }
        })""")
        page = self.open_live(context)
        add(page, "Rice", 12)
        self.assertEqual((self.sent, self.beacons), ([], []))

    def test_copies_on_other_addresses_send_nothing(self):
        requests = []
        self.page.on("request", lambda request: requests.append(request.url))
        self.page.reload()
        add(self.page, "Rice", 12)
        self.assertEqual([url for url in requests if not url.startswith(self.url) or "/api/" in url], [])

    def test_planner_works_when_a_blocker_removes_the_privacy_script(self):
        self.page.route("**/privacy.js", lambda route: route.abort())
        self.page.reload()
        add(self.page, "Rice", 12)
        expect(self.page.locator("#order strong")).to_have_text(["Rice"])
