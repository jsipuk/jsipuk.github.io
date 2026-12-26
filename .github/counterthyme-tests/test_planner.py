"""Regression checks for CounterThyme and saved meals from the Supper Club planner.

From the repo root, run `python -B -m unittest discover -s tests/counterthyme -v`.
Requires Python 3, Playwright, and Chromium. Set CHROMIUM_EXECUTABLE if Chromium
is outside PATH, or use Playwright's managed browser (playwright install chromium).
"""
import json
import unittest

from playwright.sync_api import expect

from planner_browser import KEY, PlannerBrowserTest, add, hold_lock


class PlannerTest(PlannerBrowserTest):
    def test_legacy_meal_and_midnight(self):
        meal = {"serve": "00:10", "items": [
            {"name": "Peas", "duration": 10}, {"name": "Roast", "duration": 50}
        ]}
        self.page.evaluate("([k,v]) => localStorage.setItem(k,v)", [KEY, json.dumps(meal)])
        self.page.reload()
        expect(self.page.locator("#order time")).to_have_text(["23:20", "00:00"])
        expect(self.page.locator("#order small")).to_have_text(["50m · Start previous day", "10m"])
        self.page.locator("#serve").fill("19:00")
        expect(self.page.locator("#order time")).to_have_text(["18:10", "18:50"])
        self.page.reload()
        expect(self.page.locator("#serve")).to_have_value("19:00")

    def test_other_tab_cannot_resurrect_removed_meal(self):
        add(self.page, "Soup", 10)
        other = self.context.new_page()
        other.goto(self.url)
        self.page.locator(".remove").click()
        expect(self.page.locator("#order li")).to_have_count(0)
        add(self.page, "Roast", 50)
        other.locator("#serve").fill("19:30")
        expect(other.locator("#serve-clock")).to_have_text("19:30")
        self.page.reload()
        self.assertEqual(self.page.locator("#order strong").all_text_contents(), ["Roast"])
        expect(self.page.locator("#order time")).to_have_text(["18:40"])

    def test_stale_writer_before_storage_event(self):
        add(self.page, "Soup", 10)
        self.page.evaluate("""key => {
            localStorage.setItem(key, JSON.stringify({
                serve: '18:00', items: [{name: 'Beans', duration: 5}]
            }));
            document.querySelector('.remove').click();
        }""", KEY)
        add(self.page, "Rice", 20)
        self.page.reload()
        self.assertEqual(self.page.locator("#order strong").all_text_contents(), ["Rice", "Beans"])
        expect(self.page.locator("#serve")).to_have_value("18:00")

    def test_concurrent_additions_preserve_both_tabs(self):
        other = self.context.new_page()
        other.goto(self.url)
        # Hold both submissions until they have read the same initial meal.
        hold_lock(self.page)
        for page, name in [(self.page, "Rice"), (other, "Soup")]:
            page.locator("#dish").fill(name)
            page.locator("#minutes").fill("10")
            page.locator(".add-dish").click()
        self.page.evaluate("window.releaseLock()")
        for page in (self.page, other):
            expect(page.locator("#order strong")).to_have_text(["Rice", "Soup"])
        self.page.reload()
        expect(self.page.locator("#order strong")).to_have_text(["Rice", "Soup"])

    def test_queued_writer_waits_until_the_previous_save_is_visible(self):
        other = self.context.new_page()
        other.goto(self.url)
        # Model a renderer that receives the Web Lock before its storage replica.
        other.evaluate("""key => {
            const get = Storage.prototype.getItem;
            const before = localStorage.getItem(key);
            Storage.prototype.getItem = function (name) {
                if (name === key && this === localStorage) return before;
                return get.call(this, name);
            };
            window.deliverWrite = () => {
                Storage.prototype.getItem = get;
                dispatchEvent(new StorageEvent('storage', {key, newValue: localStorage.getItem(key)}));
            };
        }""", KEY)
        add(self.page, "Rice", 15)
        other.locator("#dish").fill("Soup")
        other.locator("#minutes").fill("10")
        other.locator(".add-dish").click()
        self.assertTrue(other.evaluate("""async key => {
            for (let attempt = 0; attempt < 100; attempt++) {
                const {pending} = await navigator.locks.query();
                if (pending.some(lock => lock.name.startsWith(key + '/published/'))) return true;
                await new Promise(resolve => setTimeout(resolve, 10));
            }
            return false;
        }""", KEY))
        expect(self.page.locator("#order strong")).to_have_text(["Rice"])
        other.evaluate("deliverWrite()")
        expect(other.locator("#order strong")).to_have_text(["Rice", "Soup"])
        self.page.reload()
        expect(self.page.locator("#order strong")).to_have_text(["Rice", "Soup"])

    def test_denied_locks_and_storage_keep_session_usable(self):
        self.page.add_init_script("""
            navigator.locks.request = () => Promise.reject(new DOMException('Blocked', 'SecurityError'));
            Object.defineProperty(window, 'localStorage', {
                get() { throw new DOMException('Blocked', 'SecurityError'); }
            });
        """)
        self.page.reload()
        add(self.page, "Soup", 10)
        expect(self.page.get_by_role("status")).to_contain_text("not saved")

    def test_damaged_time_preserves_valid_rows(self):
        meal = {"serve": "25:00", "items": [None, {"name": "Rice", "duration": 15}]}
        self.page.evaluate("([k,v]) => localStorage.setItem(k,v)", [KEY, json.dumps(meal)])
        self.page.reload()
        expect(self.page.locator("#order time")).to_have_text(["18:45"])
        expect(self.page.get_by_role("status")).to_contain_text("could not be restored")
        self.page.locator("#serve").fill("12:00")
        expect(self.page.locator("#order time")).to_have_text(["11:45"])
        self.page.reload()
        expect(self.page.locator("#order strong")).to_have_text(["Rice"])

    def test_double_click_only_removes_one_item(self):
        add(self.page, "Soup", 10)
        add(self.page, "Soup", 10)
        add(self.page, "Rice", 15)
        self.page.locator(".remove").first.dblclick()
        expect(self.page.locator("#order strong")).to_have_text(["Soup", "Soup"])
        self.page.get_by_role("button", name="Remove Soup").last.click()
        expect(self.page.locator("#order strong")).to_have_text(["Soup"])
        self.page.reload()
        self.assertEqual(self.page.locator("#order strong").all_text_contents(), ["Soup"])

    def test_double_click_does_not_submit_empty_fields(self):
        self.page.locator("#dish").fill("Rice")
        self.page.locator("#minutes").fill("15")
        self.page.locator(".add-dish").dblclick()
        expect(self.page.locator("#order strong")).to_have_text(["Rice"])
        expect(self.page.locator('[aria-invalid="true"]')).to_have_count(0)

    def test_enter_on_serve_does_not_add_draft(self):
        self.page.locator("#dish").fill("Rice")
        self.page.locator("#minutes").fill("15")
        self.page.locator("#serve").press("Enter")
        expect(self.page.locator("#dish")).to_have_value("Rice")
        self.assertEqual(self.page.locator("#order li").count(), 0)

    def test_validation_replaces_stale_success(self):
        add(self.page, "Soup", 10)
        self.page.locator("#dish").press("Enter")
        expect(self.page.locator("#dish")).to_be_focused()
        expect(self.page.locator("#dish")).to_have_attribute("aria-invalid", "true")
        self.assertIn("dish name", self.page.get_by_role("status").inner_text().lower())

    def test_failed_write_is_explicit_and_retry_persists(self):
        add(self.page, "Soup", 10)
        self.page.evaluate("""() => {
            Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
        }""")
        self.page.locator(".remove").click()
        expect(self.page.locator("#order li")).to_have_count(0)
        self.assertIn("not saved", self.page.get_by_role("status").inner_text().lower())
        self.page.reload()
        expect(self.page.locator("#order strong")).to_have_text(["Soup"])
        self.page.locator(".remove").click()
        expect(self.page.locator("#order li")).to_have_count(0)
        self.page.reload()
        expect(self.page.locator("#order li")).to_have_count(0)

    def test_failed_script_has_recovery_message(self):
        self.page.route("**/app.js*", lambda route: route.abort())
        self.page.reload()
        self.assertTrue(self.page.locator(".add-dish").is_disabled())
        self.assertIn("javascript", self.page.locator("body").inner_text().lower())
        self.page.unroute("**/app.js*")
        self.page.reload()
        add(self.page, "Soup", 10)


    def test_invalid_fields_and_duration_boundaries(self):
        form = self.page.get_by_role("form", name="Dish planner")
        dish = form.get_by_label("Meal", exact=True)
        minutes = form.get_by_label("Minutes")
        submit = self.page.get_by_role("button", name="Add dish")
        expect(self.page).to_have_title("CounterThyme · Cooking time planner")
        expect(self.page.locator("#empty")).to_be_visible()
        expect(self.page.locator("#serve")).to_have_value("19:00")
        submit.click()
        expect(dish).to_be_focused()
        expect(dish).to_have_attribute("aria-invalid", "true")
        expect(minutes).to_have_value("45")
        expect(minutes).not_to_have_attribute("aria-invalid", "true")
        dish.fill("Carrots")
        for duration in (0, 1.5, 1440):
            with self.subTest(duration=duration):
                minutes.fill(str(duration))
                submit.click()
                expect(minutes).to_be_focused()
                expect(self.page.locator("#order li")).to_have_count(0)

        self.page.locator("#serve").fill("23:59")
        add(self.page, "Herbs", 1)
        add(self.page, "Stock", 1439)
        expect(self.page.locator("#order time")).to_have_text(["00:00", "23:58"])
        self.page.locator("#serve").fill("")
        self.page.locator("#serve").press("Tab")
        expect(self.page.locator("#serve")).to_have_attribute("aria-invalid", "true")
        expect(self.page.locator("#serve-clock")).to_have_text("23:59")

    def test_malformed_saved_plan(self):
        self.page.evaluate("key => localStorage.setItem(key, '{')", KEY)
        self.page.reload()
        expect(self.page.locator("#empty")).to_be_visible()
        expect(self.page.locator("#serve")).to_have_value("19:00")
        add(self.page, "Soup", 30)
        expect(self.page.locator("#order time")).to_have_text(["18:30"])

    def test_large_text_reflow(self):
        add(self.page, "X" * 80, 1439)
        self.page.locator(".add-dish").click()
        for theme in ("light", "dark"):
            self.page.emulate_media(color_scheme=theme)
            for scale, widths in [(100, (220, 320, 375, 768, 1024, 1440)), (200, (320, 390, 880, 1280))]:
                self.page.evaluate("scale => document.documentElement.style.fontSize = scale", f"{scale}%")
                self.page.evaluate("document.fonts.ready")
                for width in widths:
                    with self.subTest(theme=theme, scale=scale, width=width):
                        self.page.set_viewport_size({"width": width, "height": 800})
                        self.assertTrue(self.page.evaluate("""() =>
                            document.documentElement.scrollWidth <= innerWidth &&
                            [...document.querySelectorAll('time, .field-error')].every(
                                node => node.scrollWidth <= node.clientWidth + 1
                            )"""))


if __name__ == "__main__":
    unittest.main(verbosity=2)
