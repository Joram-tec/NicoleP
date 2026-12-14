import {
  DEDICATION_VARIATIONS,
  FROM_NAME,
  HER_NAME,
  LOVE_NOTES,
  NOTE_BODIES,
  NOTE_CLOSERS,
  NOTE_DETAILS,
  NOTE_HAPPY_BODIES,
  NOTE_OPENERS,
} from "./config.js";
import { addDays, daysBetween, parseDate } from "./prediction-engine.mjs";

const COMFORT_MOODS = new Set(["low", "anxious", "frustrated", "irritable"]);

function hashNumber(value) {
  let hash = 2166136261;
  for (const character of String(value)) {
    hash ^= character.charCodeAt(0);
    hash = Math.imul(hash, 16777619);
  }
  return hash >>> 0;
}

function normaliseText(value) {
  return String(value ?? "")
    .replace(/[ \t]+/g, " ")
    .replace(/\s+([,.;!?])/g, "$1")
    .replace(/([.!?]){2,}/g, "$1")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim()
    .replace(/(^|[.!?]\s+)([a-z])/g, (_match, prefix, letter) => `${prefix}${letter.toUpperCase()}`);
}

function fillTemplate(template, context) {
  const values = {
    name: context.name || HER_NAME,
    from: context.from || FROM_NAME,
    day: context.day ?? "",
    daysTogether: context.daysTogether ?? "",
    monthsTogether: context.monthsTogether ?? "",
    yearsTogether: context.yearsTogether ?? "",
    yearWord: Number(context.yearsTogether) === 1 ? "year" : "years",
    daysToBirthday: context.daysToBirthday ?? "",
    timeOfDay: context.timeOfDay ?? "",
    weekday: context.weekday ?? "",
    age: context.age ?? "",
    daysToAnniversary: context.daysToAnniversary ?? "",
    nextMilestone: context.nextMilestone ?? "",
  };
  return normaliseText(String(template ?? "").replace(/\{([a-zA-Z][a-zA-Z0-9]*)\}/g, (match, key) => (
    Object.hasOwn(values, key) ? String(values[key]) : ""
  )));
}

export function formatNoteText(template, context = {}) {
  return fillTemplate(template, context).replace(/\{[^{}]*\}/g, "");
}

function phaseName(phase) {
  if (phase === "ovulation" || phase === "ovulation/fertile") return "fertile";
  return Object.hasOwn(NOTE_BODIES, phase) ? phase : "unknown";
}

function moodName(mood) {
  if (mood === "irritable") return "frustrated";
  return mood || "";
}

function contextSignature(context, date) {
  const symptoms = [...new Set(context.symptoms ?? [])].sort().join(",");
  const extras = (context.extraNotes ?? []).join("|");
  return [date, phaseName(context.phase), moodName(context.mood), symptoms, context.special ?? "", context.daysTogether ?? "", context.daysToBirthday ?? "", extras].join("~");
}

function recentParts(history, date, variation, signature) {
  return (Array.isArray(history) ? history : [])
    .filter((entry) => {
      if (!entry || !parseDate(entry.date) || !Array.isArray(entry.parts)) return false;
      const age = daysBetween(entry.date, date);
      if (age < 0 || age >= 14) return false;
      if (age > 0) return true;
      return entry.signature !== signature || entry.variation < variation;
    })
    .flatMap((entry) => entry.parts);
}

function choosePart(pool, prefix, seed, excluded, fallbacks = []) {
  const source = Array.isArray(pool) && pool.length ? pool : fallbacks;
  if (!source.length) return { id: `${prefix}:empty`, text: "" };
  let candidates = source.map((text, index) => ({ id: `${prefix}:${index}`, text: String(text) }));
  const available = candidates.filter((part) => !excluded.has(part.id));
  if (available.length) candidates = available;
  const selected = candidates[hashNumber(`${seed}|${prefix}`) % candidates.length];
  return selected;
}

function careTipFor(context) {
  if (typeof context.careTip === "string" && context.careTip.trim()) return normaliseText(context.careTip);
  if ((context.symptoms ?? []).includes("cramps")) return "A warm compress and a little rest might feel comforting.";
  if (COMFORT_MOODS.has(moodName(context.mood))) return "A small pause and a sip of water may be a kind place to start.";
  return "";
}

export function generateNote(context = {}, { date = context.date ?? context.today, history = [], variation = 0 } = {}) {
  const today = parseDate(date) ? date : localDateString();
  const signature = contextSignature(context, today);
  const excluded = new Set(recentParts(history, today, variation, signature));
  const seed = `${today}|${signature}|${Math.max(0, Math.trunc(variation))}`;
  const phase = phaseName(context.phase);
  const mood = moodName(context.mood);
  const symptoms = context.symptoms ?? [];
  const isComfort = COMFORT_MOODS.has(mood) || symptoms.includes("cramps");
  const isHappy = mood === "happy";
  const bodyGroup = context.special ? "special" : isComfort ? (phase === "period" ? "period" : "luteal") : phase;
  const bodyFallback = LOVE_NOTES[phase] ?? LOVE_NOTES.general;
  const opener = choosePart(NOTE_OPENERS, "opener", seed, excluded);
  const isHappyOnly = isHappy && !isComfort && !context.special;
  const bodies = isHappyOnly ? NOTE_HAPPY_BODIES : NOTE_BODIES[bodyGroup] ?? NOTE_BODIES.unknown;
  const body = choosePart(bodies, isHappyOnly ? "happy" : bodyGroup, seed, excluded, bodyFallback);
  const extraNotes = (Array.isArray(context.extraNotes) ? context.extraNotes : []).filter((note) => typeof note === "string" && note.trim());
  const detailsPool = [
    ...NOTE_DETAILS.filter((detail) => !detail.includes("{day}") || context.day !== "" && context.day !== null && context.day !== undefined),
    ...extraNotes,
    ...(Number(context.daysToBirthday) >= 1 && Number(context.daysToBirthday) <= 7
      ? [Number(context.daysToBirthday) === 1 ? "Your birthday is tomorrow; I hope you feel celebrated." : "Your birthday is {daysToBirthday} days away; I hope you feel celebrated."]
      : []),
    ...(Number(context.daysToAnniversary) >= 1 && Number(context.daysToAnniversary) <= 7
      ? [Number(context.daysToAnniversary) === 1 ? "Our anniversary is tomorrow, and I am glad this story is ours." : "Our anniversary is {daysToAnniversary} days away, and I am glad this story is ours."]
      : []),
  ];
  const details = choosePart(detailsPool, "detail", seed, excluded);
  const closer = choosePart(NOTE_CLOSERS, "closer", seed, excluded);
  const parts = [opener, body, details, closer];
  const substitutions = { ...context, date: today };
  const careTip = isComfort ? careTipFor(context) : "";
  const textParts = [
    fillTemplate(opener.text, substitutions),
    fillTemplate(body.text, substitutions),
    [fillTemplate(details.text, substitutions), careTip].filter(Boolean).join(" "),
    fillTemplate(closer.text, substitutions),
  ];
  const text = normaliseText(textParts.filter(Boolean).join("\n\n"))
    .replace(/\{[^{}]*\}/g, "")
    .replace(/\s+([,.;!?])/g, "$1")
    .replace(/([.!?]){2,}/g, "$1");
  return {
    text,
    parts: parts.map((part) => part.id),
    signature,
    variation: Math.max(0, Math.trunc(variation)),
    careTip,
  };
}

export function getSpecialNote(notes, date, context = {}) {
  if (!notes || !parseDate(date)) return null;
  if (typeof notes.dated?.[date] === "string" && notes.dated[date].trim()) {
    return { text: fillTemplate(notes.dated[date], context), kind: "dated" };
  }
  const yearlyKey = date.slice(5);
  if (typeof notes.yearly?.[yearlyKey] === "string" && notes.yearly[yearlyKey].trim()) {
    return { text: fillTemplate(notes.yearly[yearlyKey], context), kind: "yearly" };
  }
  return null;
}

export function buildDedication(context = {}) {
  const name = context.name || HER_NAME;
  const from = context.from || FROM_NAME;
  const timeGreeting = {
    morning: `Good morning, ${name}.`,
    afternoon: `Good afternoon, ${name}.`,
    evening: `Good evening, ${name}.`,
    night: `A quiet hello, ${name}.`,
  }[context.timeOfDay] ?? `A note for you, ${name}.`;
  const previous = Number.isInteger(context.previousOptionIndex) ? context.previousOptionIndex : -1;
  const optionIndex = DEDICATION_VARIATIONS.length
    ? (previous < 0 ? hashNumber(context.date ?? "dedication") % DEDICATION_VARIATIONS.length : (previous + 1) % DEDICATION_VARIATIONS.length)
    : -1;
  const paragraphs = [
    timeGreeting,
    fillTemplate(context.core ?? "", { ...context, name, from }),
    `We have shared ${context.daysTogether ?? 0} ${Number(context.daysTogether) === 1 ? "day" : "days"} and ${context.monthsTogether ?? 0} ${Number(context.monthsTogether) === 1 ? "month" : "months"} together, and I am grateful for every one.`,
    optionIndex >= 0 ? fillTemplate(DEDICATION_VARIATIONS[optionIndex], { ...context, name, from }) : "",
  ];
  if (Number(context.daysToBirthday) >= 0 && Number(context.daysToBirthday) <= 7) {
    paragraphs.push(context.daysToBirthday === 0
      ? `It is your birthday today, ${name}; I hope you feel celebrated in every little way.`
      : `Your birthday is ${context.daysToBirthday} ${context.daysToBirthday === 1 ? "day" : "days"} away, and I am already looking forward to celebrating you.`);
  }
  if (Number(context.daysToAnniversary) >= 0 && Number(context.daysToAnniversary) <= 7) {
    paragraphs.push(context.daysToAnniversary === 0
      ? "Today is our anniversary, and I am so thankful our paths found each other."
      : `Our anniversary is ${context.daysToAnniversary} ${context.daysToAnniversary === 1 ? "day" : "days"} away. I am glad I get to keep building this life with you.`);
  }
  paragraphs.push(`With all my love, always,\n${from} ♡`);
  return { text: paragraphs.filter(Boolean).join("\n\n"), optionIndex };
}

function localDateString(date = new Date()) {
  return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
