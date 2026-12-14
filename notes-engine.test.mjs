import test from "node:test";
import assert from "node:assert/strict";
import { buildDedication, formatNoteText, generateNote, getSpecialNote } from "./notes-engine.js";
import { DEDICATION_VARIATIONS, LOVE_NOTES, NOTE_BODIES, NOTE_CLOSERS, NOTE_DETAILS, NOTE_HAPPY_BODIES, NOTE_OPENERS } from "./config.js";

const context = {
  date: "2026-12-17",
  name: "Nicole",
  from: "Joram",
  timeOfDay: "evening",
  weekday: "Thursday",
  phase: "luteal",
  day: 24,
  mood: "calm",
  symptoms: [],
  daysTogether: 1095,
  monthsTogether: 35,
  yearsTogether: 2,
  daysToBirthday: 294,
  daysToAnniversary: 1,
  nextMilestone: 1500,
};

test("note and dedication pools meet their requested minimum sizes", () => {
  assert.equal(NOTE_OPENERS.length >= 15, true);
  assert.equal(Object.values(NOTE_BODIES).every((bodies) => bodies.length >= 15), true);
  assert.equal(NOTE_DETAILS.length >= 15, true);
  assert.equal(NOTE_CLOSERS.length >= 15, true);
  assert.equal(NOTE_HAPPY_BODIES.length >= 15, true);
  assert.equal(DEDICATION_VARIATIONS.length >= 8, true);
  assert.equal(Object.values(LOVE_NOTES).reduce((total, notes) => total + notes.length, 0) >= 50, true);
});

test("note selection is stable for the same date and context", () => {
  const first = generateNote(context, { variation: 0 });
  const repeat = generateNote(context, { variation: 0 });
  assert.deepEqual(repeat, first);
  assert.doesNotMatch(first.text, /\{[^{}]+\}/);
  assert.doesNotMatch(first.text, /[.!?]{2}/);
});

test("note placeholders are filled and unknown placeholders are removed", () => {
  const formatted = formatNoteText("Good {weekday}, {name}. Love, {from}. {missing}", context);
  assert.equal(formatted, "Good Thursday, Nicole. Love, Joram.");
});

test("notes without cycle data avoid empty cycle-day details", () => {
  const note = generateNote({ ...context, date: "2026-12-14", phase: "unknown", day: "" });
  assert.doesNotMatch(note.text, /cycle day\s*;/i);
  assert.doesNotMatch(note.text, /\{[^{}]+\}/);
});

test("recent note parts are avoided for the next variation", () => {
  const first = generateNote(context, { variation: 0 });
  const history = [{ date: context.date, signature: first.signature, variation: 0, parts: first.parts }];
  const second = generateNote(context, { variation: 1, history });
  assert.equal(first.parts.some((part) => second.parts.includes(part)), false);
  assert.notEqual(first.text, second.text);
});

test("recent note parts are also avoided on the next calendar day", () => {
  const first = generateNote(context);
  const tomorrow = { ...context, date: "2026-12-18" };
  const next = generateNote(tomorrow, {
    history: [{ date: context.date, signature: first.signature, variation: first.variation, parts: first.parts }],
  });
  assert.equal(first.parts.some((part) => next.parts.includes(part)), false);
});

test("comfort moods and cramps choose kind bodies and include a care tip", () => {
  const anxious = generateNote({ ...context, mood: "anxious" });
  assert.equal(anxious.careTip.length > 0, true);
  assert.equal(anxious.parts.some((part) => part.startsWith("luteal:")), true);
  const cramps = generateNote({ ...context, phase: "fertile", mood: "happy", symptoms: ["cramps"] });
  assert.equal(cramps.careTip.length > 0, true);
  assert.equal(cramps.parts.some((part) => part.startsWith("luteal:")), true);
});

test("happy mood selects celebratory copy and dated notes outrank yearly notes", () => {
  const happy = generateNote({ ...context, mood: "happy" });
  assert.equal(happy.parts.some((part) => part.startsWith("happy:")), true);
  const override = getSpecialNote({
    dated: { "2026-12-18": "Today is ours, Nicole." },
    yearly: { "12-18": "A yearly note." },
  }, "2026-12-18");
  assert.deepEqual(override, { text: "Today is ours, Nicole.", kind: "dated" });
  assert.equal(getSpecialNote({ yearly: { "10-07": "Happy birthday." } }, "2026-10-07").kind, "yearly");
  assert.equal(getSpecialNote({}, "2026-10-08"), null);
});

test("dedication builds contextual paragraphs and rotates without repeating", () => {
  const first = buildDedication({ ...context, core: "A permanent note.", daysToBirthday: 3, daysToAnniversary: 1 });
  const second = buildDedication({ ...context, core: "A permanent note.", previousOptionIndex: first.optionIndex });
  assert.notEqual(second.optionIndex, first.optionIndex);
  assert.match(first.text, /Good evening, Nicole/);
  assert.match(first.text, /1 day away/);
  assert.match(first.text, /3 days away/);
  assert.match(first.text, /1095 days and 35 months together/);
  assert.match(first.text, /With all my love, always,\nJoram/);
});
