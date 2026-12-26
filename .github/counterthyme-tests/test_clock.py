"""The masthead clock uses the device's time zone and updates without changing a meal."""
from datetime import datetime, timezone

from playwright.sync_api import expect

from planner_browser import PlannerBrowserTest


class CurrentTimeTest(PlannerBrowserTest):
    def test_local_clock_updates_across_a_minute_and_after_resume(self):
        context = self.browser.new_context(timezone_id="Asia/Kolkata")
        self.addCleanup(context.close)
        page = context.new_page()
        page.clock.install(time=datetime(2026, 1, 1, 10, 14, 0, tzinfo=timezone.utc))
        page.clock.pause_at(datetime(2026, 1, 1, 10, 14, 59, tzinfo=timezone.utc))
        page.goto(self.url)
        clock = page.locator("#current-time")
        expect(clock).to_have_text("15:44")
        page.clock.run_for(1000)
        expect(clock).to_have_attribute("datetime", "15:45")
        expect(clock).to_have_text("15:45")

        page.clock.set_system_time(datetime(2026, 1, 1, 18, 30, tzinfo=timezone.utc))
        page.evaluate("window.dispatchEvent(new PageTransitionEvent('pageshow'))")
        expect(clock).to_have_text("00:00")
        expect(page.locator("#serve")).to_have_value("19:00")
