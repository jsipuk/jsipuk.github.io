"""Edit a dish from the schedule, including edits delayed behind another tab."""
from playwright.sync_api import expect

from planner_browser import KEY, PlannerBrowserTest, add, hold_lock


class EditTests(PlannerBrowserTest):
    def setUp(self):
        super().setUp()
        self.dialog = self.page.get_by_role("dialog", name="Edit dish")
        self.name = self.dialog.get_by_label("Dish", exact=True)
        self.minutes = self.dialog.get_by_role("group", name="Cooking time").get_by_label("Minutes", exact=True)
        self.notes = self.dialog.get_by_label("Notes (optional)")
        self.save = self.dialog.get_by_role("button", name="Save changes")

    def open_editor(self, name):
        self.page.get_by_role("button", name="Edit " + name, exact=True).last.click()
        expect(self.name).to_be_focused()

    def saved_items(self):
        return self.page.evaluate("key => JSON.parse(localStorage.getItem(key)).items", KEY)

    def test_edit_duplicate_reorders_one_dish_and_preserves_notes(self):
        add(self.page, "Soup", 10)
        add(self.page, "Soup", 10)
        self.open_editor("Soup")
        self.name.fill("  Broth  ")
        self.minutes.fill("40")
        self.notes.fill("  Cover <loosely>.\nStir once.  ")
        self.save.click()
        expect(self.dialog).to_be_hidden()
        expect(self.page.get_by_role("button", name="Edit Broth")).to_be_focused()
        expect(self.page.locator("#order strong")).to_have_text(["Broth", "Soup"])
        expect(self.page.locator("#order time")).to_have_text(["18:20", "18:50"])
        expect(self.page.locator(".dish-notes")).to_have_text(["Cover <loosely>.\nStir once."])
        self.page.reload()
        self.open_editor("Broth")
        expect(self.notes).to_have_value("Cover <loosely>.\nStir once.")
        self.notes.fill("")
        self.save.click()
        expect(self.dialog).to_be_hidden()
        self.page.reload()
        expect(self.page.locator(".dish-notes")).to_have_count(0)
        items = self.saved_items()
        self.assertEqual([(i["name"], i["duration"]) for i in items], [("Soup", 10), ("Broth", 40)])
        self.assertNotIn("notes", items[1])

    def test_other_tabs_serving_time_and_selected_legacy_toast_notes_both_persist(self):
        # Start with identical rows from a profile saved by a previous release.
        self.page.evaluate("""key => localStorage.setItem(key, JSON.stringify({
            serve: '19:00', items: [{name: 'Toast', duration: 5}, {name: 'Toast', duration: 5}]
        }))""", KEY)
        self.page.reload()
        self.open_editor("Toast")
        self.notes.fill("Butter the second slice.")
        other = self.context.new_page()
        other.goto(self.url)
        other.locator("#serve").fill("20:30")
        expect(self.page.locator("#serve-clock")).to_have_text("20:30")
        self.save.click()
        expect(self.dialog).to_be_hidden()
        self.page.reload()
        expect(self.page.locator("#serve")).to_have_value("20:30")
        expect(self.page.locator("#order time")).to_have_text(["20:25", "20:25"])
        rows = self.page.locator("#order li")
        expect(rows.first.locator(".dish-notes")).to_have_count(0)
        expect(rows.nth(1).locator(".dish-notes")).to_have_text("Butter the second slice.")

    def test_invalid_edit_cancel_and_escape_leave_saved_meal_intact(self):
        add(self.page, "Rice", 15)
        before = self.page.evaluate("key => localStorage.getItem(key)", KEY)
        self.open_editor("Rice")
        self.name.fill("   ")
        self.save.click()
        expect(self.name).to_be_focused()
        self.assertFalse(self.name.evaluate("field => field.validity.valid"))
        self.name.fill("Wild rice")
        for duration in ("0", "1440", "1.5"):
            self.minutes.fill(duration)
            self.save.click()
            expect(self.minutes).to_be_focused()
            self.assertFalse(self.minutes.evaluate("field => field.validity.valid"))
        self.dialog.get_by_role("button", name="Cancel").click()
        expect(self.page.get_by_role("button", name="Edit Rice")).to_be_focused()
        self.open_editor("Rice")
        expect(self.name).to_have_value("Rice")
        expect(self.minutes).to_have_value("15")
        self.notes.fill("discard")
        self.page.keyboard.press("Escape")
        expect(self.dialog).to_be_hidden()
        expect(self.page.get_by_role("button", name="Edit Rice")).to_be_focused()
        self.assertEqual(self.page.evaluate("key => localStorage.getItem(key)", KEY), before)

    def test_stale_editor_cannot_change_replacement_with_identical_name(self):
        add(self.page, "Peas", 5)
        self.open_editor("Peas")
        self.name.fill("Stale edit")
        other = self.context.new_page()
        other.goto(self.url)
        other.get_by_role("button", name="Remove Peas").click()
        expect(other.locator("#empty")).to_be_visible()
        add(other, "Peas", 5)
        self.save.click()
        expect(self.dialog.get_by_role("status")).to_contain_text("meal changed")
        expect(self.name).to_have_value("Stale edit")
        self.dialog.get_by_role("button", name="Cancel").click()
        expect(self.page.get_by_role("button", name="Edit Peas")).to_be_focused()
        self.page.reload()
        expect(self.page.locator("#order strong")).to_have_text(["Peas"])
        expect(self.page.locator("#order time")).to_have_text(["18:55"])

    def test_concurrent_edit_of_target_preserves_both_notes_for_review(self):
        add(self.page, "Toast", 5)
        self.open_editor("Toast")
        self.notes.fill("Keep my draft")
        other = self.context.new_page()
        other.goto(self.url)
        other.get_by_role("button", name="Edit Toast").click()
        other.get_by_label("Notes (optional)").fill("Already saved by B")
        other.get_by_role("button", name="Save changes").click()
        expect(other.locator(".dish-notes")).to_have_text("Already saved by B")
        self.save.click()
        expect(self.dialog.get_by_role("status")).to_contain_text("meal changed")
        expect(self.notes).to_have_value("Keep my draft")
        self.assertEqual(self.saved_items()[0]["notes"], "Already saved by B")
        self.page.reload()
        expect(self.notes).to_have_value("Keep my draft")
        # A conflict recognised on restore can disable retry immediately.
        if self.save.is_enabled():
            self.save.click()
        expect(self.dialog.get_by_role("status")).to_contain_text("meal changed")
        self.dialog.get_by_role("button", name="Cancel").click()
        self.page.reload()
        expect(self.dialog).to_be_hidden()
        expect(self.page.locator(".dish-notes")).to_have_text("Already saved by B")

    def test_reload_while_edit_is_queued_restores_draft_for_correct_duplicate(self):
        add(self.page, "Toast", 5)
        add(self.page, "Toast", 5)
        other = self.context.new_page()
        other.goto(self.url)
        hold_lock(other)
        self.open_editor("Toast")
        self.name.fill("Sourdough toast")
        self.minutes.fill("8")
        self.notes.fill("Turn once.")
        self.save.click()
        self.page.wait_for_function("""async key =>
            (await navigator.locks.query()).pending.some(lock => lock.name === key)
        """, arg=KEY)
        warnings = []

        def leave(dialog):
            warnings.append(dialog.type)
            dialog.accept()

        self.page.once("dialog", leave)
        self.page.reload()
        self.assertEqual(warnings, ["beforeunload"])
        other.evaluate("releaseLock()")
        other.evaluate("key => navigator.locks.request(key, () => {})", KEY)
        expect(self.name).to_have_value("Sourdough toast")
        expect(self.minutes).to_have_value("8")
        expect(self.notes).to_have_value("Turn once.")
        self.assertEqual([item["name"] for item in self.saved_items()], ["Toast", "Toast"])
        self.save.click()
        expect(self.dialog).to_be_hidden()
        self.page.reload()
        expect(self.dialog).to_be_hidden()
        items = self.saved_items()
        self.assertEqual([(i["name"], i["duration"], i.get("notes")) for i in items],
                         [("Toast", 5, None), ("Sourdough toast", 8, "Turn once.")])

    def test_cancel_queued_edit_then_reopen_and_save(self):
        add(self.page, "Roast", 60)
        other = self.context.new_page()
        other.goto(self.url)
        hold_lock(other)
        self.open_editor("Roast")
        self.name.fill("Discard")
        self.save.click()
        expect(self.dialog.get_by_role("status")).to_contain_text("Waiting")
        self.page.keyboard.press("Escape")
        self.open_editor("Roast")
        expect(self.name).to_have_value("Roast")
        self.name.fill("Keep")
        self.save.click()
        other.evaluate("releaseLock()")
        expect(self.dialog).to_be_hidden()
        expect(self.page.get_by_role("button", name="Edit Keep")).to_be_focused()
        self.page.reload()
        expect(self.page.locator("#order strong")).to_have_text(["Keep"])

    def test_failed_edit_write_remains_visible_and_warns(self):
        add(self.page, "Bread", 20)
        self.page.evaluate("""() => {
            const write = Storage.prototype.setItem;
            Storage.prototype.setItem = function(key, value) {
                if (this === localStorage) throw new DOMException('Full', 'QuotaExceededError');
                return write.call(this, key, value);
            };
        }""")
        self.open_editor("Bread")
        self.notes.fill("Turn halfway.")
        self.save.click()
        expect(self.dialog.get_by_role("status")).to_contain_text("not saved")
        expect(self.notes).to_have_value("Turn halfway.")
        self.assertNotIn("notes", self.saved_items()[0])
        self.page.reload()
        expect(self.notes).to_have_value("Turn halfway.")
        self.save.click()
        expect(self.dialog).to_be_hidden()
        self.page.reload()
        expect(self.dialog).to_be_hidden()
        expect(self.page.locator(".dish-notes")).to_have_text("Turn halfway.")
