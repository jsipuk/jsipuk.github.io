"""Check the native time control and the space used by plain and annotated rows."""
from playwright.sync_api import expect

from planner_browser import KEY, PlannerBrowserTest


class MobileLayoutTest(PlannerBrowserTest):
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
