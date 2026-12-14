import test from "node:test";
import assert from "node:assert/strict";
import { addDays, averageCycleLength, daysBetween, getCalendarDayTypes, getCyclePrediction, parseDate } from "./prediction-engine.mjs";

test("date arithmetic is timezone-independent across month ends and leap days", () => {
  assert.equal(addDays("2024-02-28", 1), "2024-02-29");
  assert.equal(addDays("2024-02-29", 1), "2024-03-01");
  assert.equal(addDays("2025-01-31", 1), "2025-02-01");
  assert.equal(addDays("2025-03-09", 1), "2025-03-10");
  assert.equal(daysBetween("2025-03-08", "2025-03-10"), 2);
  assert.equal(parseDate("2025-02-29"), null);
});

test("cycle average uses history and falls back when history is insufficient", () => {
  assert.equal(averageCycleLength(["2025-01-01"], 30), 30);
  assert.equal(averageCycleLength(["2025-01-01", "2025-01-29", "2025-02-28"]), 29);
  assert.equal(averageCycleLength(["2025-01-01", "2025-01-10"], 31), 31);
});

test("prediction reports phase, countdown, and fertile dates", () => {
  const result = getCyclePrediction({
    lastPeriodStart: "2025-01-01",
    cycleStarts: ["2024-12-04", "2025-01-01"],
    cycleLength: 30,
    periodLength: 5,
    today: "2025-01-13",
  });
  assert.equal(result.cycleLength, 28);
  assert.equal(result.currentCycleDay, 13);
  assert.equal(result.phase, "fertile");
  assert.equal(result.nextPeriodDate, "2025-01-29");
  assert.equal(result.ovulationDate, "2025-01-14");
  assert.equal(result.fertileStart, "2025-01-09");
  assert.equal(result.fertileEnd, "2025-01-15");
  assert.equal(result.daysUntilPeriod, 16);
});

test("an early recorded period end updates today's phase without changing predicted period length", () => {
  const result = getCyclePrediction({
    lastPeriodStart: "2025-01-01",
    cycleLength: 28,
    periodLength: 5,
    currentPeriodLength: 3,
    today: "2025-01-04",
  });
  assert.equal(result.phase, "follicular");
  assert.equal(result.currentPeriodLength, 3);
  assert.equal(result.periodLength, 5);
});

test("missing and late periods are represented without negative countdown text assumptions", () => {
  assert.equal(getCyclePrediction({ today: "2025-04-01" }).hasData, false);
  const late = getCyclePrediction({ lastPeriodStart: "2025-01-01", today: "2025-02-02", cycleLength: 28 });
  assert.equal(late.daysUntilPeriod, -4);
  assert.equal(late.isLate, true);
});

test("calendar predictions continue at least twelve months ahead", () => {
  const prediction = getCyclePrediction({ lastPeriodStart: "2025-01-01", today: "2025-01-10", cycleLength: 28, periodLength: 5 });
  const calendar = getCalendarDayTypes({ month: 12, year: 2026, prediction, periodStarts: [], logs: [] });
  assert.equal(Object.keys(calendar).length, 31);
  assert.equal(Object.entries(calendar).some(([date, kinds]) => date.startsWith("2026-12-") && kinds.includes("predicted")), true);
});

test("calendar includes full month predictions and existing period/log markers", () => {
  const prediction = getCyclePrediction({ lastPeriodStart: "2025-01-20", today: "2025-02-01", cycleLength: 28, periodLength: 5 });
  const calendar = getCalendarDayTypes({ month: 2, year: 2025, prediction, periodStarts: ["2025-01-20"], logs: ["2025-02-01"] });
  assert.equal(calendar["2025-02-01"].includes("today"), true);
  assert.equal(calendar["2025-02-01"].includes("logged"), true);
  assert.equal(calendar["2025-02-02"].includes("ovulation"), true);
  assert.equal(calendar["2025-02-17"].includes("predicted"), true);
});
