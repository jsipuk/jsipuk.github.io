"""Keyboard and touch regressions for changes to the cooking order."""

from playwright.sync_api import expect

from planner_browser import KEY, PlannerBrowserTest, add, hold_lock


class OrderFocusTests(PlannerBrowserTest):
    def load_meal(self, page, names):
        page.goto(self.url)
        meal = {"serve": "18:00", "items": [{"name": name, "duration": 10} for name in names]}
        page.evaluate("([key, meal]) => localStorage.setItem(key, JSON.stringify(meal))", [KEY, meal])
        page.reload()

    def test_time_change_preserves_focused_duplicate(self):
        self.load_meal(self.page, ["Rice", "Soup", "Rice", "Oats"])
        other = self.context.new_page()
        other.goto(self.url)
        rice = self.page.get_by_role("button", name="Remove Rice").nth(1)
        rice.focus()
        other.locator("#serve").fill("12:34")
        expect(self.page.locator("#serve-clock")).to_have_text("12:34")
        expect(rice).to_be_focused()
        self.page.keyboard.press("Tab")
        expect(self.page.get_by_role("checkbox", name="Start cooking Oats")).to_be_focused()
        self.page.keyboard.press("Tab")
        expect(self.page.get_by_role("button", name="Edit Oats")).to_be_focused()
        self.page.keyboard.press("Tab")
        expect(self.page.get_by_role("button", name="Remove Oats")).to_be_focused()

    def test_rows_inserted_above_focused_edit_keep_it_visible(self):
        self.page.set_viewport_size({"width": 390, "height": 320})
        self.load_meal(self.page, [f"Dish {i}" for i in range(1, 31)])
        other = self.context.new_page()
        other.goto(self.url)
        target = self.page.get_by_role("button", name="Edit Dish 15", exact=True)
        target.focus()
        expect(target).to_be_in_viewport(ratio=1)
        for i in range(8):
            add(other, f"Long cook {i}", 90)
        rows = self.page.locator("#order li")
        expect(rows).to_have_count(38)
        expect(rows.nth(22).locator("strong")).to_have_text("Dish 15")
        expect(target).to_be_focused()
        expect(target).to_be_in_viewport(ratio=1)

    def test_long_order_removal_keeps_place(self):
        for method in ("keyboard", "touch"):
            with self.subTest(method=method):
                context = self.browser.new_context(
                    viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True
                )
                self.addCleanup(context.close)
                page = context.new_page()
                self.load_meal(page, [f"Dish {i}" for i in range(1, 31)])
                removes = page.locator(".remove")
                target = removes.nth(28)
                target.scroll_into_view_if_needed()
                if method == "keyboard":
                    target.press("Enter")
                else:
                    target.tap()
                expect(removes).to_have_count(29)
                nearby = page.get_by_role("button", name="Remove Dish 30", exact=True)
                expect(nearby).to_be_focused()
                expect(nearby).to_be_in_viewport(ratio=1)
                self.assertGreater(page.evaluate("scrollY"), 0)
                nearby.press("Enter")
                expect(removes).to_have_count(28)
                expect(removes.last).to_have_attribute("aria-label", "Remove Dish 28")
                expect(removes.last).to_be_focused()
                expect(removes.last).to_be_in_viewport(ratio=1)

    def test_removing_duplicate_focuses_adjacent_dish(self):
        self.load_meal(self.page, ["Rice", "Soup", "Bread", "Oats", "Rice"])
        self.page.get_by_role("button", name="Remove Rice").first.press("Enter")
        expect(self.page.locator("#order strong")).to_have_text(["Soup", "Bread", "Oats", "Rice"])
        expect(self.page.get_by_role("button", name="Remove Soup")).to_be_focused()

    def test_removing_last_dish_focuses_dish_field(self):
        self.load_meal(self.page, ["Rice"])
        self.page.locator(".remove").press("Space")
        expect(self.page.locator("#empty")).to_be_visible()
        expect(self.page.locator("#dish")).to_be_focused()

    def test_queued_removal_respects_new_focus(self):
        self.load_meal(self.page, ["Rice", "Soup"])
        other = self.context.new_page()
        other.goto(self.url)
        hold_lock(other)
        self.page.get_by_role("button", name="Remove Rice").press("Enter")
        expect(self.page.locator(".remove")).to_have_count(2)
        self.page.locator("#minutes").focus()
        other.evaluate("window.releaseLock()")
        expect(self.page.locator("#order strong")).to_have_text(["Soup"])
        expect(self.page.locator("#minutes")).to_be_focused()

    def test_two_rapid_taps_remove_only_one_dish(self):
        context = self.browser.new_context(
            viewport={"width": 390, "height": 844}, is_mobile=True, has_touch=True
        )
        self.addCleanup(context.close)
        page = context.new_page()
        self.load_meal(page, ["Rice", "Soup", "Peas"])
        first = page.locator(".remove").first
        first.scroll_into_view_if_needed()
        box = first.bounding_box()
        point = (box["x"] + box["width"] / 2, box["y"] + box["height"] / 2)
        page.touchscreen.tap(*point)
        page.touchscreen.tap(*point)
        page.evaluate("key => navigator.locks.request(key, () => {})", KEY)
        expect(page.locator("#order strong")).to_have_text(["Soup", "Peas"])
