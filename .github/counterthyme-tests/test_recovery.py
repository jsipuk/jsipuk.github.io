"""Exercise storage permission changes and interrupted submissions under real Web Locks."""
from playwright.sync_api import expect

from planner_browser import KEY, PlannerBrowserTest, add, hold_lock


class RecoveryTest(PlannerBrowserTest):
    def deny_meal_storage(self):
        self.page.add_init_script("""
            for (const method of ['getItem', 'setItem']) {
                const original = Storage.prototype[method];
                Storage.prototype[method] = function (...args) {
                    if (this === localStorage && sessionStorage.permission !== 'granted') {
                        throw new DOMException('Denied', 'SecurityError');
                    }
                    return original.apply(this, args);
                };
            }
        """)
        self.page.reload()
        expect(self.page.get_by_role("status")).to_contain_text("storage is unavailable")

    def test_denied_storage_recovers_to_empty_meal(self):
        self.deny_meal_storage()
        add(self.page, "Peas")
        expect(self.page.get_by_role("status")).to_contain_text("not saved")
        expect(self.page.get_by_role("status")).not_to_contain_text("added")
        self.page.evaluate("sessionStorage.permission = 'granted'")
        for name in ("Beans", "Rice"):
            add(self.page, name)
            expect(self.page.get_by_role("status")).not_to_contain_text("not saved")
        self.page.reload()
        expect(self.page.locator("#order strong")).to_have_text(["Peas", "Beans", "Rice"])

    def test_permission_restored_to_changed_meal_preserves_both_versions(self):
        other = self.context.new_page()
        other.goto(self.url)
        add(other, "Soup")
        self.deny_meal_storage()
        add(self.page, "Peas")
        other.get_by_role("button", name="Remove Soup").click()
        add(other, "Roast", 30)
        expected = other.evaluate("key => localStorage.getItem(key)", KEY)
        self.page.evaluate("sessionStorage.permission = 'granted'")
        add(self.page, "Beans")
        expect(self.page.get_by_role("status")).to_contain_text("saved meal changed")
        expect(self.page.get_by_role("status")).not_to_contain_text("added")
        expect(self.page.locator("#order strong")).to_have_text(["Peas", "Beans"])
        self.page.locator(".add-dish").click()
        expect(self.page.get_by_role("status")).to_contain_text("dish name")
        expect(self.page.get_by_role("status")).to_contain_text("not saved")
        self.assertEqual(other.evaluate("key => localStorage.getItem(key)", KEY), expected)
        self.page.reload()
        expect(self.page.locator("#order strong")).to_have_text(["Roast"])

    def queue_roast(self):
        add(self.page, "Soup")
        other = self.context.new_page()
        other.goto(self.url)
        hold_lock(other)
        self.page.locator("#dish").fill("Roast")
        self.page.locator("#minutes").fill("30")
        self.page.locator(".add-dish").click()
        self.page.wait_for_function("""async key =>
            (await navigator.locks.query()).pending.some(request => request.name === key)
        """, arg=KEY)
        expect(self.page.get_by_role("status")).to_contain_text("Waiting to save Roast")
        expect(self.page.locator("#dish")).to_have_value("Roast")
        expect(self.page.locator("#order strong")).to_have_text(["Soup"])
        return other

    def test_pending_add_is_restored_after_reload(self):
        other = self.queue_roast()
        dialog_types = []

        def cancel_navigation(dialog):
            dialog_types.append(dialog.type)
            dialog.dismiss()

        self.page.once("dialog", cancel_navigation)
        with self.page.expect_event("dialog"):
            self.page.evaluate("setTimeout(() => location.reload(), 0)")
        self.assertEqual(dialog_types, ["beforeunload"])
        expect(self.page.get_by_role("status")).to_contain_text("Waiting to save Roast")

        self.page.once("dialog", lambda dialog: dialog.accept())
        self.page.reload()
        other.evaluate("window.releaseLock()")
        other.evaluate("key => navigator.locks.request(key, () => {})", KEY)
        expect(self.page.locator("#order strong")).to_have_text(["Soup"])
        expect(self.page.locator("#dish")).to_have_value("Roast")
        expect(self.page.locator("#minutes")).to_have_value("30")
        expect(self.page.get_by_role("status")).to_contain_text("Check the order")
        self.page.locator(".add-dish").click()
        expect(self.page.locator("#order strong")).to_have_text(["Roast", "Soup"])
        self.page.reload()
        expect(self.page.locator("#dish")).to_have_value("")
        expect(self.page.locator("#order strong")).to_have_text(["Roast", "Soup"])

    def test_delayed_completion_preserves_newer_invalid_draft_and_focus(self):
        other = self.queue_roast()
        self.page.locator(".add-dish").click()
        self.page.locator("#dish").fill("Beans")
        self.page.locator("#minutes").fill("0")
        self.page.locator("#minutes").press("Enter")
        expect(self.page.get_by_role("status")).to_contain_text("whole number")
        other.evaluate("window.releaseLock()")
        expect(self.page.locator("#order strong")).to_have_text(["Roast", "Soup"])
        expect(self.page.locator("#dish")).to_have_value("Beans")
        expect(self.page.locator("#minutes")).to_have_value("0")
        expect(self.page.locator("#minutes")).to_be_focused()
        expect(self.page.locator("#minutes")).to_have_attribute("aria-invalid", "true")
        expect(self.page.get_by_role("status")).to_contain_text("whole number")
        expect(self.page.get_by_role("status")).not_to_contain_text("added")
        self.page.locator("#minutes").fill("5")
        self.page.locator(".add-dish").click()
        expect(self.page.locator("#order strong")).to_have_text(["Roast", "Soup", "Beans"])
        self.page.reload()
        expect(self.page.locator("#order strong")).to_have_text(["Roast", "Soup", "Beans"])

    def test_other_tab_preserves_incomplete_serving_time(self):
        other = self.context.new_page()
        other.goto(self.url)
        self.page.locator("#serve").fill("")
        self.page.locator("#serve").press("Tab")
        add(other, "Bread")
        expect(self.page.locator("#order strong")).to_have_text(["Bread"])
        expect(self.page.locator("#serve")).to_have_value("")
        expect(self.page.locator("#serve-error")).to_be_visible()
        expect(self.page.get_by_role("status")).to_contain_text("Choose a serving time")

    def test_damaged_external_meal_reports_recovery(self):
        other = self.context.new_page()
        other.goto(self.url)
        other.evaluate("""key => localStorage.setItem(key, JSON.stringify({
            serve: '25:67', items: [{name: 'Rice', duration: 10}, null]
        }))""", KEY)
        expect(self.page.locator("#order strong")).to_have_text(["Rice"])
        expect(self.page.get_by_role("status")).to_contain_text("could not be restored")
