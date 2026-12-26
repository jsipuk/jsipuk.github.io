"""Exercise the live preset sheet, storage transactions, keyboard and touch layouts."""
from playwright.sync_api import expect

from planner_browser import KEY, PlannerBrowserTest, add, hold_lock


class PresetTests(PlannerBrowserTest):
    def setUp(self):
        super().setUp()
        self.opener = self.page.get_by_role("button", name="Load preset", exact=True)
        self.sheet = self.page.get_by_role("dialog", name="Load preset")
        self.load = self.sheet.get_by_role("button", name="Load dishes")
        self.timing = self.sheet.locator("#confirm-timings")

    def selected(self, name):
        return self.sheet.get_by_role("checkbox", name=name, exact=True)

    def open_without_turkey(self):
        self.opener.click()
        self.selected("Roast turkey").uncheck()
        self.timing.check()

    def saved(self):
        return self.page.evaluate("key => JSON.parse(localStorage.getItem(key))", KEY)

    def test_catalogue_customisation_and_explicit_timing_confirmation(self):
        self.opener.click()
        expect(self.sheet.get_by_role("combobox")).to_have_value("traditional-christmas")
        expected = {"Roast turkey": None, "Roast potatoes": 60, "Honey-roasted parsnips": 40,
                    "Roasted carrots": 40, "Pigs in blankets": 30, "Stuffing": 30,
                    "Yorkshire puddings": 25, "Cauliflower cheese": 30, "Brussels sprouts": 15,
                    "Braised red cabbage": 45, "Peas": 5, "Bread sauce": 15, "Gravy": 15}
        for name, duration in expected.items():
            expect(self.selected(name)).to_be_checked()
            m = self.sheet.get_by_label(name + " minutes", exact=True)
            h = self.sheet.get_by_label(name + " hours", exact=True)
            self.assertEqual((h.input_value(), m.input_value()),
                             ("", "") if duration is None else (str(duration // 60), str(duration % 60)))
        for name in ["Gammon", "Roast beef", "Nut roast", "Mashed potatoes", "Green beans", "Christmas pudding"]:
            expect(self.selected(name)).not_to_be_checked()
            expect(self.sheet.get_by_label(name + " minutes", exact=True)).to_be_disabled()
        self.load.click()
        expect(self.sheet.get_by_label("Roast turkey minutes")).to_be_focused()
        self.sheet.get_by_label("Roast turkey hours").fill("2")
        self.sheet.get_by_label("Roast turkey minutes").fill("30")
        self.selected("Peas").uncheck()
        self.selected("Gammon").check()
        self.sheet.get_by_label("Gammon minutes").fill("90")
        self.load.click()
        expect(self.timing).to_be_focused()
        self.timing.check()
        self.sheet.get_by_label("Gravy minutes").fill("10")
        expect(self.timing).not_to_be_checked()
        self.timing.check()
        self.load.click()
        expect(self.sheet).to_be_hidden()
        expect(self.opener).to_be_focused()
        self.page.reload()
        items = self.saved()["items"]
        expected.update({"Roast turkey": 150, "Gravy": 10, "Gammon": 90})
        del expected["Peas"]
        self.assertEqual({i["name"]: i["duration"] for i in items}, expected)
        self.assertEqual(len({i["id"] for i in items}), len(expected))

    def test_cancel_escape_and_empty_selection_leave_meal_and_entry_draft_intact(self):
        add(self.page, "Soup", 30)
        self.page.locator("#dish").fill("Unsubmitted bread")
        original = self.saved()
        self.open_without_turkey()
        self.sheet.get_by_label("Replace all existing dishes").check()
        self.page.keyboard.press("Escape")
        expect(self.opener).to_be_focused()
        self.assertEqual(self.saved(), original)
        self.opener.click()
        expect(self.selected("Roast turkey")).to_be_checked()
        expect(self.sheet.get_by_label("Replace all existing dishes")).not_to_be_checked()
        for control in self.sheet.locator('.preset-row input[type="checkbox"]').all():
            control.uncheck()
        self.load.click()
        expect(self.sheet.get_by_role("status")).to_contain_text("at least one dish")
        self.sheet.get_by_role("button", name="Cancel").click()
        expect(self.page.locator("#dish")).to_have_value("Unsubmitted bread")
        self.assertEqual(self.saved(), original)

    def test_append_and_replace_are_explicit_and_preserve_serving_time(self):
        add(self.page, "Peas", 7)
        self.page.locator("#serve").fill("17:00")
        original = self.saved()["items"][0]
        self.open_without_turkey()
        self.load.click()
        expect(self.sheet.get_by_label("Append to existing dishes")).to_be_focused()
        self.assertEqual(self.saved()["items"], [original])
        self.sheet.get_by_label("Append to existing dishes").check()
        self.load.click()
        expect(self.sheet).to_be_hidden()
        items = self.saved()["items"]
        self.assertEqual(items[0], original)
        self.assertEqual([i["duration"] for i in items if i["name"] == "Peas"], [7, 5])
        self.open_without_turkey()
        self.sheet.get_by_label("Replace all existing dishes").check()
        self.load.click()
        expect(self.sheet).to_be_hidden()
        meal = self.saved()
        self.assertEqual(meal["serve"], "17:00")
        self.assertEqual(len(meal["items"]), 12)
        self.assertNotIn(original["id"], [i["id"] for i in meal["items"]])

    def test_external_add_to_empty_meal_and_stale_replace_require_fresh_choice(self):
        other = self.context.new_page()
        other.goto(self.url)
        self.open_without_turkey()
        add(other, "Keep", 20)
        self.load.click()
        expect(self.sheet.get_by_role("status")).to_contain_text("meal changed")
        self.sheet.get_by_label("Replace all existing dishes").check()
        hold_lock(other)
        self.load.click()
        expect(self.load).to_be_disabled()
        other.evaluate("""key => {
            const meal = JSON.parse(localStorage.getItem(key));
            meal.items[0].notes = 'Later edit';
            localStorage.setItem(key, JSON.stringify(meal));
            releaseLock();
        }""", KEY)
        expect(self.sheet.get_by_role("status")).to_contain_text("meal changed")
        expect(self.sheet.get_by_label("Replace all existing dishes")).not_to_be_checked()
        self.sheet.get_by_label("Append to existing dishes").check()
        add(other, "New", 5)
        self.load.click()
        expect(self.sheet).to_be_hidden()
        items = self.saved()["items"]
        self.assertEqual(len(items), 14)
        self.assertEqual([(i["name"], i.get("notes")) for i in items[:2]], [("Keep", "Later edit"), ("New", None)])

    def test_cancel_queued_load_and_retry_after_failed_write(self):
        other = self.context.new_page()
        other.goto(self.url)
        hold_lock(other)
        self.open_without_turkey()
        self.load.click()
        expect(self.load).to_be_disabled()
        self.sheet.get_by_role("button", name="Cancel").click()
        other.evaluate("releaseLock()")
        other.evaluate("key => navigator.locks.request(key, () => {})", KEY)
        self.assertIsNone(self.saved())
        self.open_without_turkey()
        self.page.evaluate("""() => {
            const write = Storage.prototype.setItem;
            Storage.prototype.setItem = function (...args) {
                Storage.prototype.setItem = write;
                throw new DOMException('Full', 'QuotaExceededError');
            };
        }""")
        self.load.click()
        expect(self.sheet.get_by_role("status")).to_contain_text("not saved")
        expect(self.selected("Roast turkey")).not_to_be_checked()
        self.assertIsNone(self.saved())
        self.load.click()
        expect(self.sheet).to_be_hidden()
        self.assertEqual(len(self.saved()["items"]), 12)

    def test_a_second_data_only_preset_carries_rest_and_notes(self):
        def second_preset(route):
            response = route.fetch()
            extra = """mealPresets.push({ id: 'example', name: 'Example meal', items: [
                { name: 'Pie', duration: 75, rest: 10, notes: 'Slice at the table.' }
            ] });"""
            route.fulfill(response=response, body=response.text() + "\n" + extra)

        self.page.route("**/v1.3.0/presets.js", second_preset)
        self.page.reload()
        self.open_without_turkey()
        self.sheet.get_by_role("combobox").select_option("example")
        expect(self.timing).not_to_be_checked()
        expect(self.sheet.locator(".preset-row")).to_have_count(1)
        self.timing.check()
        self.load.click()
        expect(self.page.locator("#order time")).to_have_text(["17:35", "18:50"])
        expect(self.page.locator(".dish-notes")).to_have_text("Slice at the table.")
        expect(self.page.locator(".rest-row strong")).to_have_text("Rest Pie")

    def test_desktop_focus_containment_escape_and_sheet_geometry(self):
        self.opener.click()
        expect(self.sheet.get_by_role("combobox")).to_be_focused()
        self.page.keyboard.press("Tab")
        expect(self.selected("Roast turkey")).to_be_focused()
        self.load.focus()
        self.page.keyboard.press("Tab")
        self.assertFalse(self.page.locator("#dish-form").evaluate("el => el.contains(document.activeElement)"))
        self.page.keyboard.press("Tab")
        self.assertTrue(self.sheet.evaluate("el => el.contains(document.activeElement)"))
        box = self.sheet.bounding_box()
        view = self.page.viewport_size
        self.assertLessEqual(box["width"], 520)
        self.assertLessEqual(box["height"], 610)
        self.assertAlmostEqual(box["y"] * 2 + box["height"], view["height"], delta=3)
        self.page.keyboard.press("Escape")
        expect(self.opener).to_be_focused()

    def test_touch_sheet_reflows_and_serving_control_aligns(self):
        context = self.browser.new_context(viewport={"width": 390, "height": 844},
                                           has_touch=True, is_mobile=True, device_scale_factor=3)
        self.addCleanup(context.close)
        page = context.new_page()
        page.goto(self.url)
        page.get_by_role("button", name="Load preset").tap()
        sheet = page.get_by_role("dialog")
        for width, height, scale in [(320, 568, 100), (390, 844, 200), (568, 320, 100), (844, 390, 100)]:
            page.set_viewport_size({"width": width, "height": height})
            page.evaluate("p => document.documentElement.style.fontSize = p + '%'", scale)
            box = sheet.bounding_box()
            self.assertAlmostEqual(box["y"] + box["height"], height, delta=1)
            self.assertAlmostEqual(box["width"], width, delta=1)
            self.assertTrue(sheet.evaluate("""el => [document.documentElement, el,
                el.querySelector('.preset-scroll')].every(n => n.scrollWidth <= n.clientWidth + 1)"""))
            row = sheet.locator(".preset-row").first
            for control in (row.locator("label"), row.locator('input[type="number"]').first):
                self.assertGreaterEqual(control.bounding_box()["height"], 44)
        sheet.get_by_role("checkbox", name="Roast turkey", exact=True).tap()
        sheet.get_by_role("button", name="Cancel").tap()
        expect(sheet).to_be_hidden()
        form = page.locator("#dish-form")
        times = [form.locator("#" + i).bounding_box() for i in ("serve", "hours", "minutes")]
        self.assertEqual(times[1]["y"], times[2]["y"])
        self.assertAlmostEqual(times[0]["x"] + times[0]["width"], times[2]["x"] + times[2]["width"], delta=1)
