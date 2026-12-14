import test from "node:test";
import assert from "node:assert/strict";
import { getSpecialDayContext } from "./special-days.mjs";

test("relationship duration and anniversary are computed from the configured start date", () => {
  const context = getSpecialDayContext("2026-12-18");
  assert.equal(context.daysTogether, 1096);
  assert.equal(context.monthsTogether, 36);
  assert.equal(context.yearsTogether, 3);
  assert.equal(context.anniversaryToday, true);
  assert.equal(context.daysToAnniversary, 0);
  assert.equal(context.celebrations.includes("anniversary"), true);
});

test("monthsary and anniversary proximity handle the eighteenth", () => {
  const context = getSpecialDayContext("2026-12-17");
  assert.equal(context.monthsaryToday, false);
  assert.equal(context.daysToAnniversary, 1);
  assert.equal(context.daysToBirthday, 294);
  const monthsary = getSpecialDayContext("2026-11-18");
  assert.equal(monthsary.monthsaryToday, true);
  assert.equal(monthsary.monthsTogether, 35);
});

test("the relationship start date is not mistaken for its first anniversary", () => {
  const context = getSpecialDayContext("2026-12-18", { relationshipStart: "2026-12-18" });
  assert.equal(context.anniversaryToday, false);
  assert.equal(context.anniversaryDate, "2027-12-18");
  assert.equal(context.daysToAnniversary, 365);
});

test("birthday countdown, age, leap day, and year boundary are calendar-safe", () => {
  const before = getSpecialDayContext("2026-10-06");
  assert.equal(before.daysToBirthday, 1);
  assert.equal(before.age, 20);
  const birthday = getSpecialDayContext("2026-10-07");
  assert.equal(birthday.daysToBirthday, 0);
  assert.equal(birthday.age, 21);
  assert.equal(birthday.birthdayToday, true);
  assert.equal(getSpecialDayContext("2024-02-29").daysTogether, 73);
  assert.equal(getSpecialDayContext("2025-01-01").daysToAnniversary, 351);
});

test("milestones are celebrated on their date and continue in 500-day steps", () => {
  const hundred = getSpecialDayContext("2024-03-27");
  assert.equal(hundred.daysTogether, 100);
  assert.equal(hundred.milestone, 100);
  assert.equal(hundred.nextMilestoneDay, 200);
  const after = getSpecialDayContext("2029-12-18");
  assert.equal(after.nextMilestoneDay % 500, 0);
});

test("anniversary and birthday previews use the expected real calendar dates", () => {
  assert.equal(getSpecialDayContext("2026-12-18").anniversaryDate, "2026-12-18");
  assert.equal(getSpecialDayContext("2026-12-19").anniversaryDate, "2027-12-18");
  assert.equal(getSpecialDayContext("2026-10-08").birthdayDate, "2027-10-07");
  assert.throws(() => getSpecialDayContext("2026-02-30"), RangeError);
});
