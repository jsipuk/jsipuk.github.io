"""Check the native time control and the space used by plain and annotated rows."""
from playwright.sync_api import expect

from planner_browser import KEY, PlannerBrowserTest, add


class MobileLayoutTest(PlannerBrowserTest):
    def test_touch_checklist_and_step_editor_fit_with_large_text(self):
        context = self.browser.new_context(viewport={"width": 320, "height": 640},
                                           has_touch=True, is_mobile=True)
        self.addCleanup(context.close)
        page = context.new_page()
        page.goto(self.url)
        add(page, "Roast potatoes", 60)
        hit = page.locator(".timeline-tick")
        self.assertGreaterEqual(min(hit.bounding_box()["width"], hit.bounding_box()["height"]), 44)
        hit.locator("time").tap()
        expect(page.get_by_role("checkbox", name="Start cooking Roast potatoes")).to_be_checked()
        page.get_by_role("button", name="Edit Roast potatoes").tap()
        page.locator("#edit-steps summary").tap()
        page.get_by_role("button", name="Add step").tap()
        page.locator(".step-label").fill("Turn the roast potatoes gently")
        page.locator(".step-when").select_option("after-start")
        page.locator(".step-minutes").fill("30")
        for width, percent in [(320, 100), (320, 200), (667, 100)]:
            page.set_viewport_size({"width": width, "height": 640})
            page.evaluate("p => document.documentElement.style.fontSize = p + '%'", percent)
            self.assertTrue(page.locator("#edit-dialog").evaluate("""dialog =>
                dialog.scrollWidth <= dialog.clientWidth + 1 &&
                document.documentElement.scrollWidth <= innerWidth"""))
        page.get_by_role("button", name="Save changes").tap()
        page.set_viewport_size({"width": 320, "height": 640})
        expect(page.locator(".step-row time")).to_have_text("18:30")
        expect(page.locator(".step-row input")).not_to_be_checked()
        expect(page.locator(".cooking-row input:checked")).to_have_count(1)

    def test_time_input_aligns_with_add_dish_when_padding_is_outside_its_width(self):
        self.page.set_viewport_size({"width": 402, "height": 874})
        self.page.emulate_media(color_scheme="dark")
        picker = self.page.locator("#serve")
        picker.fill("17:00")
        # Model the padded native time field shown in the mobile report.
        picker.evaluate("el => { el.style.boxSizing = 'content-box' }")
        box = picker.bounding_box()
        button = self.page.locator(".add-dish").bounding_box()
        self.assertAlmostEqual(box["x"], button["x"], delta=1)
        self.assertAlmostEqual(box["x"] + box["width"], button["x"] + button["width"], delta=1)
        expect(self.page.locator("#serve-clock")).to_have_text("17:00")

    def test_picker_and_timeline_fit(self):
        items = [{"name": "Peas", "duration": 10} for _ in range(30)]
        items[-1]["notes"] = "Stir halfway.\n" + "LongNote" * 15
        self.page.evaluate("([k, v]) => localStorage.setItem(k, JSON.stringify(v))",
                           [KEY, {"serve": "19:00", "items": items}])
        self.page.reload()
        picker = self.page.locator("#serve")
        picker.fill("00:10")
        picker.press("Tab")
        expect(self.page.locator("#order time").first).to_have_text("00:00")
        for width in (320, 390, 430, 667):
            for percent in (100, 200):
                with self.subTest(width=width, percent=percent):
                    self.page.set_viewport_size({"width": width, "height": 667 if width < 667 else 375})
                    self.page.evaluate("p => document.documentElement.style.fontSize = p + '%'", percent)
                    self.page.evaluate("document.fonts.ready")
                    picker.focus()
                    box = picker.bounding_box()
                    form = self.page.locator("#dish-form").bounding_box()
                    button = self.page.locator(".add-dish").bounding_box()
                    self.assertAlmostEqual(box["x"], button["x"], delta=1)
                    self.assertAlmostEqual(box["width"], button["width"], delta=1)
                    self.assertGreaterEqual(box["x"] - 4, form["x"])
                    self.assertLessEqual(box["x"] + box["width"] + 4, form["x"] + form["width"])
                    self.assertLessEqual(self.page.evaluate("document.documentElement.scrollWidth"), width)
                    rows = self.page.locator("#order li")
                    plain = rows.first.bounding_box()["height"]
                    self.assertGreater(rows.last.bounding_box()["height"], plain)
                    if percent == 100:
                        self.assertLessEqual(plain, 54)
                    for action in (".edit", ".remove"):
                        button = rows.first.locator(action).bounding_box()
                        self.assertGreaterEqual(min(button["width"], button["height"]), 44)
