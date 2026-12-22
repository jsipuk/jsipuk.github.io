"""Totals, legacy storage, separate resting events and interrupted edits."""
from playwright.sync_api import expect

from planner_browser import KEY, PlannerBrowserTest, add, hold_lock


class DurationTests(PlannerBrowserTest):
    def saved(self):
        return self.page.evaluate("key => JSON.parse(localStorage.getItem(key))", KEY)

    def test_manual_defaults_normalisation_and_natural_durations(self):
        page = self.page
        expect(page.get_by_label("Meal", exact=True)).to_have_id("dish")
        expect(page.locator("#hours")).to_have_value("0")
        expect(page.locator("#minutes")).to_have_value("45")
        expect(page.locator("#dish-form")).not_to_contain_text("Resting")
        page.locator("#dish").fill("Default")
        page.locator(".add-dish").click()
        page.locator("#dish").fill("Slow roast")
        page.locator("#hours").fill("1")
        page.locator("#minutes").fill("90")
        page.locator("#minutes").press("Tab")
        expect(page.locator("#hours")).to_have_value("2")
        expect(page.locator("#minutes")).to_have_value("30")
        page.locator(".add-dish").click()
        for name, duration in [("Mash", 84), ("Potatoes", 60), ("Peas", 15)]:
            add(page, name, duration)
        expect(page.locator("#order small")).to_have_text(["2h 30m", "1h 24m", "1h", "45m", "15m"])
        self.assertEqual([i["duration"] for i in self.saved()["items"]], [45, 150, 84, 60, 15])
        page.reload()
        expect(page.locator("#order small").first).to_have_text("2h 30m")

    def test_invalid_components_do_not_cancel_each_other_or_create_a_dish(self):
        page = self.page
        page.locator("#dish").fill("Rice")
        for h, m, invalid in [("-1", "90", "hours"), ("1", "-5", "minutes"),
                              ("0.5", "30", "hours"), ("0", "1e2", "minutes"),
                              ("23", "60", "minutes"), ("", "", "minutes")]:
            with self.subTest(hours=h, minutes=m):
                page.locator("#hours").fill(h)
                page.locator("#minutes").fill(m)
                page.locator(".add-dish").click()
                expect(page.locator("#" + invalid)).to_be_focused()
                expect(page.locator("#" + invalid)).to_have_attribute("aria-invalid", "true")
                expect(page.locator("#order li")).to_have_count(0)
        page.locator("#hours").fill("1")
        page.locator(".add-dish").click()
        expect(page.locator("#order small")).to_have_text("1h")

    def test_resting_events_interleave_cross_midnight_and_recalculate(self):
        page = self.page
        legacy = {"serve": "00:10", "items": [
            {"name": "Turkey", "duration": 120, "notes": "Carve thinly"},
            {"name": "Potatoes", "duration": 50}, {"name": "Peas", "duration": 10}]}
        page.evaluate("([k, v]) => localStorage.setItem(k, JSON.stringify(v))", [KEY, legacy])
        page.reload()
        self.assertEqual(self.saved(), legacy)
        page.get_by_role("button", name="Edit Turkey").click()
        expect(page.locator("#edit-hours")).to_have_value("2")
        expect(page.locator("#rest-minutes")).to_have_value("0")
        page.locator("#rest-minutes").fill("45")
        page.get_by_role("button", name="Save changes").click()
        expect(page.locator("#order strong")).to_have_text(["Turkey", "Potatoes", "Rest Turkey", "Peas"])
        expect(page.locator("#order time")).to_have_text(["21:25", "23:20", "23:25", "00:00"])
        expect(page.locator("#order small")).to_have_text([
            "2h · Start previous day", "50m · Start previous day", "45m · Start previous day", "10m"])
        expect(page.locator(".dish-notes")).to_have_text("Carve thinly")
        expect(page.locator(".rest-row button")).to_have_count(0)
        page.locator("#serve").fill("19:00")
        page.reload()
        expect(page.locator("#order time")).to_have_text(["16:15", "18:10", "18:15", "18:50"])
        self.assertEqual(self.saved()["items"][0]["rest"], 45)
        page.get_by_role("button", name="Edit Turkey").click()
        page.locator("#rest-minutes").fill("0")
        page.get_by_role("button", name="Save changes").click()
        expect(page.locator(".rest-row")).to_have_count(0)
        expect(page.locator("#order time").first).to_have_text("17:00")

    def test_multi_day_offset_and_reset(self):
        page = self.page
        add(page, "Stock", 1439)
        page.locator("#serve").fill("00:00")
        page.get_by_role("button", name="Edit Stock").click()
        page.locator("#rest-hours").fill("-1")
        page.get_by_role("button", name="Save changes").click()
        expect(page.locator("#rest-hours")).to_be_focused()
        page.locator("#rest-hours").fill("23")
        page.locator("#rest-minutes").fill("59")
        page.get_by_role("button", name="Save changes").click()
        expect(page.locator("#order time")).to_have_text(["00:02", "00:01"])
        expect(page.locator("#order small")).to_have_text(["23h 59m · Start 2 days before", "23h 59m · Start previous day"])
        page.once("dialog", lambda dialog: dialog.accept())
        page.get_by_role("button", name="Reset meal").click()
        page.reload()
        expect(page.locator("#order li")).to_have_count(0)
        expect(page.locator("#serve")).to_have_value("19:00")

    def test_interrupted_edit_recovers_cooking_and_resting_totals(self):
        page = self.page
        add(page, "Toast", 5)
        add(page, "Toast", 5)
        other = self.context.new_page()
        other.goto(self.url)
        hold_lock(other)
        page.get_by_role("button", name="Edit Toast").nth(1).click()
        page.locator("#edit-hours").fill("1")
        page.locator("#rest-minutes").fill("90")
        page.get_by_role("button", name="Save changes").click()
        expect(page.locator("#edit-status")).to_contain_text("Waiting")
        page.once("dialog", lambda dialog: dialog.accept())
        page.reload()
        other.evaluate("releaseLock()")
        expect(page.locator("#edit-status")).to_contain_text("interrupted")
        expect(page.locator("#rest-hours")).to_have_value("1")
        expect(page.locator("#rest-minutes")).to_have_value("30")
        page.get_by_role("button", name="Save changes").click()
        expect(page.locator("#edit-dialog")).to_be_hidden()
        page.reload()
        items = self.saved()["items"]
        self.assertEqual([(i["duration"], i.get("rest", 0)) for i in items], [(5, 0), (65, 90)])

    def test_rest_only_change_in_another_tab_is_an_edit_conflict(self):
        add(self.page, "Roast", 60)
        self.page.get_by_role("button", name="Edit Roast").click()
        self.page.locator("#edit-notes").fill("Keep my draft")
        other = self.context.new_page()
        other.goto(self.url)
        other.get_by_role("button", name="Edit Roast").click()
        other.locator("#rest-minutes").fill("20")
        other.get_by_role("button", name="Save changes").click()
        self.page.get_by_role("button", name="Save changes").click()
        expect(self.page.locator("#edit-status")).to_contain_text("meal changed")
        expect(self.page.locator("#edit-notes")).to_have_value("Keep my draft")
        self.assertEqual(self.saved()["items"][0]["rest"], 20)
