"""Manual action tracking, schedules, interrupted edits and stable dish/step IDs."""
from datetime import datetime, timezone

from playwright.sync_api import expect

from planner_browser import KEY, PlannerBrowserTest, add, hold_lock


class ChecklistTest(PlannerBrowserTest):
    def extra_steps(self):
        section = self.page.locator("#edit-steps")
        if not section.evaluate("el => el.open"):
            section.locator("summary").click()
        return section

    def add_step(self, label, when="checklist", minutes=None):
        section = self.extra_steps()
        section.get_by_role("button", name="Add step", exact=True).click()
        row = section.locator(".step-fields").last
        row.get_by_label("Action", exact=True).fill(label)
        row.get_by_label("When", exact=True).select_option(when)
        if minutes is not None:
            row.get_by_label("Minutes after starting").fill(str(minutes))
        return row

    def save(self):
        self.page.get_by_role("button", name="Save changes").click()
        expect(self.page.locator("#edit-dialog")).to_be_hidden()

    def check(self, name, *, checked=True, index=0):
        tick = self.page.get_by_role("checkbox", name=name, exact=True).nth(index)
        tick.set_checked(checked)
        expect(self.page.locator("#notice")).to_contain_text(name + (" checked." if checked else " unchecked."))
        return tick

    def test_a_due_time_never_checks_an_action_and_a_delay_keeps_manual_progress(self):
        page = self.page
        page.clock.install(time=datetime(2026, 12, 25, 10, 0, tzinfo=timezone.utc))
        page.reload()
        add(page, "Potatoes", 60)
        page.get_by_role("button", name="Edit Potatoes").click()
        page.locator("#rest-minutes").fill("10")
        self.add_step("Turn the tray", "after-start", 30)
        self.add_step("Bring to table", "serve")
        self.save()
        page.locator("#serve").fill("12:00")
        expect(page.locator("#serve-clock")).to_have_text("12:00")
        raw = page.evaluate("k => localStorage.getItem(k)", KEY)
        page.clock.fast_forward(4 * 60 * 60 * 1000)
        expect(page.locator("#order input:checked")).to_have_count(0)
        self.assertEqual(page.evaluate("k => localStorage.getItem(k)", KEY), raw)
        self.check("Start cooking Potatoes")
        page.locator("#serve").fill("15:00")
        expect(page.locator("#order time")).to_have_text(["13:50", "14:20", "14:50", "15:00"])
        page.reload()
        expect(page.get_by_role("checkbox", name="Start cooking Potatoes")).to_be_checked()
        expect(page.locator("#order input:checked")).to_have_count(1)
        self.check("Rest Potatoes")
        self.check("Start cooking Potatoes", checked=False)
        page.reload()
        expect(page.locator("#order input:checked")).to_have_count(1)
        expect(page.get_by_role("checkbox", name="Rest Potatoes")).to_be_checked()

    def test_steps_can_be_untimed_timed_or_at_serving_and_cross_midnight(self):
        page = self.page
        add(page, "Turkey", 120)
        page.get_by_role("button", name="Edit Turkey").click()
        page.locator("#rest-minutes").fill("45")
        self.add_step("Find the carving board")
        self.add_step("Uncover", "after-start", 90)
        self.add_step("Carve", "serve")
        self.save()
        page.locator("#serve").fill("00:10")
        expect(page.locator("#order > li strong")).to_have_text(["Turkey", "Uncover", "Rest Turkey", "Carve"])
        expect(page.locator("#order time")).to_have_text(["21:25", "22:55", "23:25", "00:10"])
        expect(page.locator(".step-row small").first).to_contain_text("previous day")
        page.locator(".dish-checklist summary").click()
        self.check("Turkey, Find the carving board")
        expect(page.locator(".dish-checklist summary")).to_contain_text("1 of 1 done")
        expect(page.locator(".step-row :checked")).to_have_count(0)
        self.check("Turkey, Carve")
        page.reload()
        expect(page.get_by_role("checkbox", name="Turkey, Carve")).to_be_checked()
        expect(page.get_by_role("checkbox", name="Start cooking Turkey")).not_to_be_checked()
        page.locator(".dish-checklist summary").click()
        expect(page.get_by_role("checkbox", name="Turkey, Find the carving board")).to_be_checked()

    def test_duplicate_dishes_and_steps_keep_their_identity_through_edits(self):
        page = self.page
        add(page, "Toast", 5)
        add(page, "Toast", 5)
        edits = page.get_by_role("button", name="Edit Toast", exact=True)
        edits.nth(1).click()
        self.add_step("Turn")
        self.add_step("Turn")
        self.save()
        self.check("Start cooking Toast", index=1)
        page.locator(".dish-checklist summary").click()
        self.check("Toast, Turn", index=1)
        edits.nth(1).click()
        rows = page.locator("#step-fields .step-fields")
        rows.nth(1).get_by_role("button", name="Move up").click()
        rows.first.get_by_label("Action", exact=True).fill("Turn second slice")
        rows.nth(1).get_by_role("button", name="Remove step").click()
        self.add_step("Turn")
        self.save()
        expect(page.get_by_role("checkbox", name="Toast, Turn second slice")).to_be_checked()
        expect(page.get_by_role("checkbox", name="Toast, Turn", exact=True)).not_to_be_checked()
        page.reload()
        starts = page.get_by_role("checkbox", name="Start cooking Toast", exact=True)
        expect(starts.first).not_to_be_checked()
        expect(starts.nth(1)).to_be_checked()

    def test_validation_and_cancel_keep_the_saved_steps(self):
        page = self.page
        add(page, "Pie", 20)
        page.get_by_role("button", name="Edit Pie").click()
        row = self.add_step("   ")
        submit = page.get_by_role("button", name="Save changes")
        submit.click()
        expect(row.get_by_label("Action", exact=True)).to_be_focused()
        row.get_by_label("Action", exact=True).fill("Turn")
        row.get_by_label("When", exact=True).select_option("after-start")
        offset = row.get_by_label("Minutes after starting")
        for value in ("", "-1", "1.5", "21"):
            offset.fill(value)
            submit.click()
            expect(offset).to_be_focused()
        offset.fill("10")
        self.save()
        page.get_by_role("button", name="Edit Pie").click()
        page.locator(".step-remove").click()
        self.add_step("Discard this")
        page.keyboard.press("Escape")
        expect(page.get_by_role("checkbox", name="Pie, Turn")).to_be_visible()
        expect(page.locator(".dish-checklist")).to_have_count(0)
        page.get_by_role("button", name="Edit Pie").click()
        page.locator("#edit-minutes").fill("5")
        submit.click()
        expect(page.locator(".step-minutes")).to_be_focused()
        page.locator(".step-when").select_option("checklist")
        self.save()
        expect(page.locator(".step-row")).to_have_count(0)
        expect(page.locator(".dish-checklist")).to_be_visible()

    def test_concurrent_target_edit_keeps_manual_ticks_and_focused_step(self):
        page = self.page
        add(page, "Roast", 60)
        page.get_by_role("button", name="Edit Roast").click()
        self.add_step("Warm plates")
        self.save()
        other = self.context.new_page()
        other.goto(self.url)
        other.get_by_role("button", name="Edit Roast").click()
        other.locator("#edit-notes").fill("Use the blue plates")
        page.locator(".dish-checklist summary").click()
        tick = self.check("Roast, Warm plates")
        expect(tick).to_be_focused()
        other.get_by_role("button", name="Save changes").click()
        expect(page.locator(".dish-notes")).to_have_text("Use the blue plates")
        expect(tick).to_be_checked()
        expect(tick).to_be_focused()
        other.get_by_role("checkbox", name="Start cooking Roast").check()
        expect(page.get_by_role("checkbox", name="Start cooking Roast")).to_be_checked()
        self.check("Roast, Warm plates", checked=False)
        other.locator(".dish-checklist summary").click()
        expect(other.get_by_role("checkbox", name="Roast, Warm plates")).not_to_be_checked()

    def test_queued_tick_cannot_complete_a_replacement_with_the_same_name(self):
        page = self.page
        add(page, "Toast", 5)
        other = self.context.new_page()
        other.goto(self.url)
        hold_lock(other)
        page.get_by_role("checkbox", name="Start cooking Toast").check()
        expect(page.locator("#notice")).to_contain_text("Saving checklist")
        other.evaluate("""key => {
            const meal = JSON.parse(localStorage.getItem(key));
            meal.items = [{id: 'replacement', name: 'Toast', duration: 5}];
            meal.revision++;
            localStorage.setItem(key, JSON.stringify(meal));
        }""", KEY)
        # This write skips the planner's own signal, so wait for the other tab to see it.
        page.wait_for_function("key => localStorage.getItem(key).includes('replacement')", arg=KEY, polling=50)
        other.evaluate("releaseLock()")
        expect(page.locator("#notice")).to_contain_text("action changed")
        page.reload()
        expect(page.get_by_role("checkbox", name="Start cooking Toast")).not_to_be_checked()

    def test_two_tabs_checking_the_same_action_leave_it_checked(self):
        page = self.page
        add(page, "Rice", 15)
        add(page, "Peas", 5)
        other = self.context.new_page()
        other.goto(self.url)
        hold_lock(other)
        for tab in (page, other):
            tab.get_by_role("checkbox", name="Start cooking Rice").check()
        other.get_by_role("checkbox", name="Start cooking Peas").check()
        other.evaluate("releaseLock()")
        for tab in (page, other):
            expect(tab.locator("#order :checked")).to_have_count(2)
        other.evaluate("key => navigator.locks.request(key, () => {})", KEY)
        page.reload()
        expect(page.locator("#order :checked")).to_have_count(2)

    def test_failed_tick_warns_and_reload_shows_last_saved_state(self):
        page = self.page
        add(page, "Rice", 15)
        page.evaluate("""key => {
            const original = Storage.prototype.setItem;
            Storage.prototype.setItem = function(name, value) {
                if (this === localStorage && name === key) throw new DOMException('Full', 'QuotaExceededError');
                return original.call(this, name, value);
            };
        }""", KEY)
        page.get_by_role("checkbox", name="Start cooking Rice").check()
        expect(page.locator("#notice")).to_contain_text("not saved")
        expect(page.locator("#notice")).to_be_visible()
        page.reload()
        expect(page.get_by_role("checkbox", name="Start cooking Rice")).not_to_be_checked()

    def test_rest_removal_reset_and_readding_start_fresh(self):
        page = self.page
        add(page, "Roast", 60)
        page.get_by_role("button", name="Edit Roast").click()
        page.locator("#rest-minutes").fill("10")
        self.add_step("Carve", "serve")
        self.save()
        self.check("Rest Roast")
        self.check("Roast, Carve")
        page.get_by_role("button", name="Edit Roast").click()
        page.locator("#rest-minutes").fill("0")
        page.locator(".step-remove").click()
        self.save()
        page.get_by_role("button", name="Edit Roast").click()
        page.locator("#rest-minutes").fill("10")
        self.add_step("Carve", "serve")
        self.save()
        expect(page.locator("#order :checked")).to_have_count(0)
        self.check("Start cooking Roast")
        page.once("dialog", lambda dialog: dialog.accept())
        page.get_by_role("button", name="Reset meal").click()
        expect(page.locator("#empty")).to_be_visible()
        add(page, "Roast", 60)
        expect(page.locator("#order .done-toggle")).to_have_count(1)
        expect(page.locator("#order :checked")).to_have_count(0)

    def test_interrupted_step_edit_recovers_the_draft_and_saves_once(self):
        page = self.page
        add(page, "Pie", 40)
        other = self.context.new_page()
        other.goto(self.url)
        hold_lock(other)
        page.get_by_role("button", name="Edit Pie").click()
        self.add_step("Turn the pie", "after-start", 20)
        page.get_by_role("button", name="Save changes").click()
        expect(page.locator("#edit-status")).to_contain_text("Waiting")
        page.once("dialog", lambda dialog: dialog.accept())
        page.reload()
        other.evaluate("releaseLock()")
        expect(page.locator("#edit-status")).to_contain_text("interrupted")
        expect(page.locator(".step-label")).to_have_value("Turn the pie")
        expect(page.locator(".step-minutes")).to_have_value("20")
        self.save()
        page.reload()
        expect(page.get_by_role("checkbox", name="Pie, Turn the pie")).to_have_count(1)
        expect(page.locator("#order input:checked")).to_have_count(0)

    def test_turkey_preset_offers_editable_steps_without_assuming_meat_timings(self):
        page = self.page
        page.get_by_role("button", name="Load preset").click()
        sheet = page.get_by_role("dialog", name="Load preset")
        expect(sheet.get_by_label("Roast turkey hours")).to_have_value("")
        sheet.get_by_label("Roast turkey hours").fill("2")
        sheet.locator("#confirm-timings").check()
        sheet.get_by_role("button", name="Load dishes").click()
        expect(sheet).to_be_hidden()
        expect(page.locator("#order input:checked")).to_have_count(0)
        expect(page.locator(".step-row time")).to_have_text("19:00")
        page.locator(".dish-checklist summary").click()
        expect(page.get_by_role("checkbox", name="Roast turkey, Uncover if your recipe calls for it")).to_be_visible()
        page.get_by_role("button", name="Edit Roast turkey", exact=True).click()
        page.locator(".step-remove").first.click()
        self.save()
        expect(page.locator(".dish-checklist")).to_have_count(0)
