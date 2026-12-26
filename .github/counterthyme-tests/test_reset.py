"""Reset a meal through the UI, including confirmation, contention and storage failures."""
import json

from playwright.sync_api import expect

from planner_browser import KEY, PlannerBrowserTest, add, hold_lock


class ResetMealTest(PlannerBrowserTest):
    def setUp(self):
        super().setUp()
        self.reset = self.page.get_by_role("button", name="Reset meal")
        self.status = self.page.get_by_role("status")

    def confirm_next_reset(self, accept=True):
        def answer(dialog):
            self.assertEqual(dialog.type, "confirm")
            self.assertIn("All dishes and their notes", dialog.message)
            self.assertIn("19:00", dialog.message)
            if accept:
                dialog.accept()
            else:
                dialog.dismiss()

        self.page.once("dialog", answer)

    def test_cancel_and_confirm_preserve_draft_and_other_storage(self):
        meal = {"serve": "22:45", "items": [{"name": "Soup", "duration": 10, "notes": "Stir"}]}
        self.page.evaluate("""([key, meal]) => {
            localStorage.setItem(key, JSON.stringify(meal));
            localStorage.setItem('unrelated', 'keep me');
        }""", [KEY, meal])
        self.page.reload()
        self.page.locator("#dish").fill("Fresh draft")
        self.confirm_next_reset(accept=False)
        self.reset.focus()
        self.reset.press("Enter")
        expect(self.reset).to_be_focused()
        expect(self.page.locator("#order strong")).to_have_text(["Soup"])
        self.assertEqual(json.loads(self.page.evaluate("key => localStorage.getItem(key)", KEY)), meal)

        self.confirm_next_reset()
        self.reset.press("Enter")
        expect(self.page.locator("#empty")).to_be_visible()
        expect(self.page.locator("#serve")).to_have_value("19:00")
        expect(self.page.locator("#dish")).to_have_value("Fresh draft")
        expect(self.page.locator("#dish")).to_be_focused()
        expect(self.status).to_contain_text("Meal reset")
        self.page.reload()
        expect(self.page.locator("#order li")).to_have_count(0)
        expect(self.page.locator("#serve-clock")).to_have_text("19:00")
        self.assertEqual(self.page.evaluate("localStorage.getItem('unrelated')"), "keep me")

    def test_empty_meal_at_default_time_does_not_write(self):
        self.reset.click()
        expect(self.status).to_contain_text("already empty")
        self.assertIsNone(self.page.evaluate("key => localStorage.getItem(key)", KEY))

    def test_stale_queued_reset_preserves_external_meal(self):
        add(self.page, "Soup")
        other = self.context.new_page()
        other.goto(self.url)
        hold_lock(other)
        self.confirm_next_reset()
        self.reset.click()
        expect(self.status).to_contain_text("Waiting to reset")
        self.reset.click()
        self.page.wait_for_function("""async key =>
            (await navigator.locks.query()).pending.filter(r => r.name === key).length === 1
        """, arg=KEY)
        other.evaluate("""key => {
            localStorage.setItem(key, JSON.stringify({
                serve: '20:15', items: [{name: 'Roast', duration: 10}]
            }));
            window.releaseLock();
        }""", KEY)
        expect(self.status).to_contain_text("Review it before resetting")
        self.page.reload()
        expect(self.page.locator("#order strong")).to_have_text(["Roast"])
        expect(self.page.locator("#serve")).to_have_value("20:15")

    def test_pending_add_finishes_before_user_can_confirm_reset(self):
        add(self.page, "Soup")
        other = self.context.new_page()
        other.goto(self.url)
        hold_lock(other)
        self.page.locator("#dish").fill("Beans")
        self.page.locator("#minutes").fill("5")
        self.page.locator(".add-dish").click()
        self.reset.click()
        expect(self.status).to_contain_text("before resetting")
        other.evaluate("window.releaseLock()")
        expect(self.page.locator("#order strong")).to_have_text(["Soup", "Beans"])
        self.confirm_next_reset()
        self.reset.click()
        expect(self.page.locator("#empty")).to_be_visible()

    def test_failed_reset_warns_and_reload_shows_last_saved_meal(self):
        add(self.page, "Soup")
        self.page.evaluate("""() => {
            Storage.prototype.setItem = () => { throw new DOMException('Full', 'QuotaExceededError'); };
        }""")
        self.confirm_next_reset()
        self.reset.click()
        expect(self.page.locator("#empty")).to_be_visible()
        expect(self.status).to_contain_text("not saved")
        expect(self.status).not_to_contain_text("Meal reset")
        self.page.reload()
        expect(self.page.locator("#order strong")).to_have_text(["Soup"])
