import {
  BIRTHDAY,
  BIRTHDAY_MESSAGE,
  DEFAULT_CYCLE_LENGTH,
  DEFAULT_PERIOD_LENGTH,
  DEDICATION_TEXT,
  FROM_NAME,
  HER_NAME,
  LOVE_NOTES,
  UNLOCK_CODES,
} from "./config.js";
import { addDays, daysBetween, getCalendarDayTypes, getCyclePrediction, parseDate } from "./prediction-engine.mjs";

const STORAGE_KEY = "nicole-period-gift-v1";
const SESSION_KEY = "nicole-session-unlocked";
const PHASES = {
  period: { label: "Period days", title: "Take it gently", description: "Rest, comfort, and a little extra care are always allowed.", color: "#d81b4a" },
  follicular: { label: "Follicular phase", title: "A fresh stretch", description: "A new part of your rhythm. Follow what feels good to you.", color: "#e4839b" },
  fertile: { label: "Fertile window", title: "A brighter window", description: "Your predicted fertile window. Every body follows its own rhythm.", color: "#d6923e" },
  luteal: { label: "Luteal phase", title: "A softer pace", description: "Give yourself room for whatever today feels like.", color: "#b76b83" },
};
const CARE_TIPS = {
  cramps: "A warm heat pad or a cosy bath may feel comforting.",
  headache: "A glass of water and a quiet, dimmer moment might help you reset.",
  bloating: "Loose, comfy clothes and a gentle walk are both good options.",
  backache: "A warm pack or a slow, gentle stretch may feel soothing.",
  "tender breasts": "A soft, supportive layer can make the day feel more comfortable.",
  acne: "Be gentle with yourself and your skin; a simple routine is enough.",
  cravings: "You can enjoy a snack you like, without needing to justify it.",
  fatigue: "A small pause or an earlier night counts as taking good care of yourself.",
  nausea: "Small sips of water and something mild to eat may feel easier.",
  insomnia: "A calm wind-down and a little less screen time may help you settle.",
};
const MOOD_NOTES = {
  happy: "I love hearing that you feel good, {name}. I hope you get to enjoy this feeling without needing to do anything with it.",
  calm: "A calm moment is worth keeping. I'm glad you let yourself notice it, {name}.",
  okay: "Okay is a perfectly good place to be. You don't have to turn it into anything else.",
  low: "I'm sorry today feels low, {name}. You don't have to brighten it for me; I'll sit beside you in it.",
  anxious: "Take this one breath and one small thing at a time. You're not doing this alone, {name}.",
  irritable: "You can feel frustrated and still be a kind, lovely person. You don't have to hide it from me.",
};

const elements = {
  lock: document.querySelector("#lock-screen"),
  lockCard: document.querySelector(".lock-card"),
  unlockForm: document.querySelector("#unlock-form"),
  unlockCode: document.querySelector("#unlock-code"),
  unlockMessage: document.querySelector("#unlock-message"),
  app: document.querySelector("#app-shell"),
  backdrop: document.querySelector("#modal-backdrop"),
  logSheet: document.querySelector("#log-sheet"),
  dedicationSheet: document.querySelector("#dedication-sheet"),
  onboardingSheet: document.querySelector("#onboarding-sheet"),
  birthdaySheet: document.querySelector("#birthday-sheet"),
  toastRegion: document.querySelector("#toast-region"),
};

function emptyData() {
  return {
    version: 1,
    profile: {
      name: HER_NAME,
      lastPeriodStart: "",
      cycleLength: DEFAULT_CYCLE_LENGTH,
      periodLength: DEFAULT_PERIOD_LENGTH,
    },
    periodStarts: [],
    periodEnds: [],
    logs: [],
    settings: { reminders: false, reminderSent: [] },
    dedicationSeen: false,
    onboardingComplete: false,
  };
}

let data = readAppData();
let activeView = "home";
let selectedMonth = new Date().getMonth() + 1;
let selectedYear = new Date().getFullYear();
let selectedDate = localDateString();
let activeModal = null;
let pendingOnboarding = false;
let serviceWorkerRegistration = null;
let installPrompt = null;
let toastTimeout = 0;
let calendarPointerX = null;

function safeLocalGet(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    announce("Your browser couldn't open private storage. Your changes may not stay on this device.", true);
    return null;
  }
}

function safeLocalSet(key, value) {
  try {
    window.localStorage.setItem(key, value);
    return true;
  } catch {
    announce("I couldn't save that on this device. Check your browser storage settings and try again.", true);
    return false;
  }
}

function safeLocalRemove(key) {
  try {
    window.localStorage.removeItem(key);
    return true;
  } catch {
    announce("I couldn't remove the saved data. Check your browser storage settings and try again.", true);
    return false;
  }
}

function safeSessionGet(key) {
  try {
    return window.sessionStorage.getItem(key);
  } catch {
    announce("This browser couldn't keep the unlocked state for this visit.", true);
    return null;
  }
}

function safeSessionSet(key, value) {
  try {
    window.sessionStorage.setItem(key, value);
    return true;
  } catch {
    announce("This browser couldn't keep the unlocked state for this visit.", true);
    return false;
  }
}

function safeSessionRemove(key) {
  try {
    window.sessionStorage.removeItem(key);
    return true;
  } catch {
    announce("This browser couldn't reset the unlocked state.", true);
    return false;
  }
}

function readAppData() {
  const stored = safeLocalGet(STORAGE_KEY);
  if (!stored) return emptyData();
  try {
    const parsed = JSON.parse(stored);
    if (parsed?.version !== 1 || typeof parsed.profile !== "object" || !Array.isArray(parsed.logs)) {
      throw new TypeError("Saved data is not in the expected format.");
    }
    return validateImportedData(parsed);
  } catch {
    announce("I couldn't read the saved check-ins, so I've opened a fresh page. Your original backup may still be recoverable.", true);
    return emptyData();
  }
}

function saveData(message) {
  const saved = safeLocalSet(STORAGE_KEY, JSON.stringify(data));
  if (saved && message) announce(message);
  return saved;
}

function announce(message, isError = false) {
  const region = elements.toastRegion;
  if (!region) return;
  region.replaceChildren();
  const toast = document.createElement("div");
  toast.className = `toast${isError ? " error" : ""}`;
  toast.textContent = message;
  region.append(toast);
  window.clearTimeout(toastTimeout);
  toastTimeout = window.setTimeout(() => toast.remove(), 4400);
}

function localDateString(date = new Date()) {
  return `${String(date.getFullYear()).padStart(4, "0")}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function displayDate(value, options = { month: "long", day: "numeric", year: "numeric" }) {
  if (!parseDate(value)) return "Choose a date";
  const [year, month, day] = value.split("-").map(Number);
  return new Intl.DateTimeFormat(undefined, options).format(new Date(year, month - 1, day, 12));
}

function sortedPeriodStarts() {
  const values = Array.isArray(data.periodStarts) ? data.periodStarts.filter((date) => parseDate(date)) : [];
  if (data.profile.lastPeriodStart && parseDate(data.profile.lastPeriodStart)) values.push(data.profile.lastPeriodStart);
  return [...new Set(values)].sort();
}

function cyclePrediction() {
  const starts = sortedPeriodStarts();
  const lastPeriodStart = starts.at(-1) ?? "";
  const today = localDateString();
  const mostRecentEnd = lastPeriodStart ? data.periodEnds.filter((date) => date >= lastPeriodStart && date <= today).sort()[0] : null;
  const currentPeriodLength = mostRecentEnd ? daysBetween(lastPeriodStart, mostRecentEnd) + 1 : data.profile.periodLength;
  return getCyclePrediction({
    lastPeriodStart,
    cycleStarts: starts,
    cycleLength: data.profile.cycleLength,
    periodLength: data.profile.periodLength,
    currentPeriodLength,
    today,
  });
}

function replaceNames() {
  document.querySelectorAll("[data-her-name]").forEach((node) => { node.textContent = data.profile.name || HER_NAME; });
  document.querySelectorAll("[data-profile-name]").forEach((node) => { node.textContent = data.profile.name || HER_NAME; });
  document.querySelectorAll("[data-from-name]").forEach((node) => { node.textContent = FROM_NAME; });
  document.querySelector("#dedication-copy").textContent = DEDICATION_TEXT;
  document.querySelector("#birthday-copy").textContent = BIRTHDAY_MESSAGE.replaceAll(HER_NAME, data.profile.name || HER_NAME).replaceAll(FROM_NAME, FROM_NAME);
}

function showApp() {
  elements.lock.hidden = true;
  elements.app.hidden = false;
  replaceNames();
  renderAll();
  if (!data.dedicationSeen) {
    pendingOnboarding = !data.onboardingComplete;
    openModal("dedication");
  } else if (!data.onboardingComplete) {
    openModal("onboarding");
  } else {
    maybeShowBirthday();
  }
  checkReminder();
}

function unlock() {
  const code = elements.unlockCode.value.replace(/\D/g, "");
  if (!UNLOCK_CODES.includes(code)) {
    elements.unlockMessage.textContent = "Not quite. Hint: the day you were born ♡";
    elements.lockCard.classList.remove("shake");
    void elements.lockCard.offsetWidth;
    elements.lockCard.classList.add("shake");
    elements.unlockCode.select();
    return;
  }
  elements.unlockMessage.textContent = "";
  safeSessionSet(SESSION_KEY, "yes");
  showApp();
}

function openModal(name) {
  const sheets = {
    log: elements.logSheet,
    dedication: elements.dedicationSheet,
    onboarding: elements.onboardingSheet,
    birthday: elements.birthdaySheet,
  };
  const sheet = sheets[name];
  if (!sheet) return;
  closeModal(false);
  if (name === "onboarding") {
    const form = document.querySelector("#onboarding-form");
    form.elements.name.value = data.profile.name || HER_NAME;
    form.elements.lastPeriodStart.value = data.profile.lastPeriodStart || "";
    form.elements.lastPeriodStart.max = localDateString();
    form.elements.cycleLength.value = data.profile.cycleLength;
    form.elements.periodLength.value = data.profile.periodLength;
  }
  activeModal = name;
  sheet.hidden = false;
  elements.backdrop.hidden = false;
  document.body.style.overflow = "hidden";
  const focusable = sheet.querySelector("input:not([type=hidden]), button, textarea, select");
  focusable?.focus({ preventScroll: true });
}

function closeModal(runFollowup = true) {
  if (!activeModal) return;
  const closed = activeModal;
  const sheet = {
    log: elements.logSheet,
    dedication: elements.dedicationSheet,
    onboarding: elements.onboardingSheet,
    birthday: elements.birthdaySheet,
  }[closed];
  if (sheet) sheet.hidden = true;
  activeModal = null;
  elements.backdrop.hidden = true;
  document.body.style.overflow = "";
  if (!runFollowup) return;
  if (closed === "dedication") {
    data.dedicationSeen = true;
    saveData();
    if (pendingOnboarding) {
      pendingOnboarding = false;
      openModal("onboarding");
    } else {
      maybeShowBirthday();
    }
  }
  if (closed === "onboarding") maybeShowBirthday();
}

function openDedication() {
  replaceNames();
  openModal("dedication");
}

function maybeShowBirthday() {
  const now = new Date();
  const isBirthday = now.getMonth() + 1 === BIRTHDAY.month && now.getDate() === BIRTHDAY.day;
  if (isBirthday || window.location.hash === "#birthday-test") {
    const age = now.getFullYear() - BIRTHDAY.year - (now.getMonth() + 1 < BIRTHDAY.month || (now.getMonth() + 1 === BIRTHDAY.month && now.getDate() < BIRTHDAY.day) ? 1 : 0);
    document.querySelector("#birthday-age").textContent = `${age} years of being wonderfully you`;
    const confetti = document.querySelector(".birthday-sparkles");
    confetti.replaceChildren();
    const pieces = ["✿", "♡", "✦", "·"];
    for (let index = 0; index < 20; index += 1) {
      const petal = document.createElement("span");
      petal.className = "confetti-petal";
      petal.textContent = pieces[index % pieces.length];
      petal.style.setProperty("--x", `${(index * 47 + 13) % 100}%`);
      petal.style.setProperty("--delay", `${-((index * 7) % 50) / 10}s`);
      petal.style.setProperty("--duration", `${5 + (index % 5)}s`);
      petal.style.setProperty("--drift", `${(index % 2 ? 1 : -1) * (18 + index % 30)}px`);
      confetti.append(petal);
    }
    openModal("birthday");
  }
}

function setView(view) {
  if (!document.querySelector(`[data-panel="${view}"]`)) return;
  activeView = view;
  document.querySelectorAll("[data-panel]").forEach((panel) => {
    const isActive = panel.dataset.panel === view;
    panel.hidden = !isActive;
    panel.classList.toggle("active", isActive);
  });
  document.querySelectorAll("[data-view]").forEach((button) => {
    button.classList.toggle("active", button.dataset.view === view);
  });
  if (view === "calendar") renderCalendar();
  if (view === "insights") renderInsights();
  if (view === "settings") renderSettings();
  window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
}

function renderAll() {
  replaceNames();
  const now = new Date();
  document.querySelector("#today-label").textContent = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(now);
  document.querySelector("#home-date").textContent = new Intl.DateTimeFormat(undefined, { weekday: "long", month: "long", day: "numeric" }).format(now);
  renderHome();
  renderCalendar();
  renderInsights();
  renderSettings();
  setView(activeView);
}

function renderHome() {
  const prediction = cyclePrediction();
  const ring = document.querySelector("#cycle-ring");
  const day = document.querySelector("#cycle-day");
  const phaseLabel = document.querySelector("#cycle-phase");
  const phaseTitle = document.querySelector("#phase-title");
  const phaseDescription = document.querySelector("#phase-description");
  const countdown = document.querySelector("#period-countdown");
  const endButton = document.querySelector("#period-end-button");
  if (!prediction.hasData) {
    day.textContent = "—";
    phaseLabel.textContent = "your rhythm";
    phaseTitle.textContent = "A little space for you";
    phaseDescription.textContent = "Add a period start date whenever you feel ready. There is no rush.";
    countdown.textContent = "No cycle data yet";
    ring.style.background = "conic-gradient(#f7cbd7 0 34%, #f5e5e9 34% 100%)";
    ring.setAttribute("aria-label", "No cycle date entered yet");
    endButton.disabled = true;
  } else {
    const phase = PHASES[prediction.phase] ?? PHASES.luteal;
    const progress = Math.min(1, prediction.currentCycleDay / prediction.cycleLength);
    const degrees = Math.round(progress * 360);
    day.textContent = prediction.currentCycleDay;
    phaseLabel.textContent = phase.label;
    phaseTitle.textContent = phase.title;
    phaseDescription.textContent = phase.description;
    ring.style.background = `conic-gradient(${phase.color} 0deg ${degrees}deg, #f8d7e0 ${degrees}deg 245deg, #f5e8eb 245deg 360deg)`;
    ring.setAttribute("aria-label", `Cycle day ${prediction.currentCycleDay}, ${phase.label}`);
    if (prediction.daysUntilPeriod === 0) countdown.textContent = "Period expected today";
    else if (prediction.daysUntilPeriod > 0) countdown.textContent = `Next period in ${prediction.daysUntilPeriod} ${prediction.daysUntilPeriod === 1 ? "day" : "days"}`;
    else countdown.textContent = `${Math.abs(prediction.daysUntilPeriod)} ${Math.abs(prediction.daysUntilPeriod) === 1 ? "day" : "days"} late`;
    endButton.disabled = !isPeriodActive(prediction);
  }
  renderLoveNote(prediction);
}

function renderLoveNote(prediction = cyclePrediction()) {
  const group = prediction.hasData ? (prediction.phase === "period" ? "period" : prediction.phase === "luteal" ? "luteal" : prediction.phase === "fertile" ? "fertile" : "follicular") : "general";
  const notes = LOVE_NOTES[group].length ? LOVE_NOTES[group] : LOVE_NOTES.general;
  const dateHash = localDateString().split("").reduce((sum, char) => sum + char.charCodeAt(0), 0);
  const note = notes[dateHash % notes.length].replaceAll("{name}", data.profile.name || HER_NAME).replaceAll("{from}", FROM_NAME);
  document.querySelector("#love-note").textContent = note;
}

function isPeriodActive(prediction = cyclePrediction()) {
  if (!prediction.hasData || prediction.currentCycleDay < 1) return false;
  const start = sortedPeriodStarts().at(-1);
  return Boolean(start && !data.periodEnds.some((date) => date >= start && date <= localDateString()));
}

function markPeriodStarted() {
  const today = localDateString();
  if (sortedPeriodStarts().includes(today)) {
    announce("Today's already marked as a period start. I've got it ♡");
    return;
  }
  data.periodStarts = [...new Set([...data.periodStarts, today])].sort();
  data.profile.lastPeriodStart = today;
  saveData("Period start saved for today ♡");
  renderAll();
}

function markPeriodEnded() {
  if (!isPeriodActive()) {
    announce("I don't see an active period to end yet. You can add a start date first.", true);
    return;
  }
  const today = localDateString();
  if (!data.periodEnds.includes(today)) data.periodEnds.push(today);
  saveData("Period end noted. I hope you can take it gently ♡");
  renderAll();
}

function renderCalendar() {
  const monthDate = new Date(selectedYear, selectedMonth - 1, 1, 12);
  document.querySelector("#month-label").textContent = new Intl.DateTimeFormat(undefined, { month: "long", year: "numeric" }).format(monthDate);
  const daysInMonth = new Date(Date.UTC(selectedYear, selectedMonth, 0)).getUTCDate();
  const firstDay = new Date(Date.UTC(selectedYear, selectedMonth - 1, 1)).getUTCDay();
  const mondayOffset = (firstDay + 6) % 7;
  const prediction = cyclePrediction();
  const types = getCalendarDayTypes({
    month: selectedMonth,
    year: selectedYear,
    prediction,
    periodStarts: sortedPeriodStarts(),
    logs: data.logs.map((log) => log.date),
  });
  const grid = document.querySelector("#calendar-grid");
  grid.replaceChildren();
  for (let blank = 0; blank < mondayOffset; blank += 1) {
    const empty = document.createElement("span");
    empty.className = "calendar-day empty";
    empty.setAttribute("aria-hidden", "true");
    grid.append(empty);
  }
  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${String(selectedYear).padStart(4, "0")}-${String(selectedMonth).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const kinds = types[date] ?? [];
    const button = document.createElement("button");
    button.type = "button";
    button.className = `calendar-day${kinds.map((kind) => ` ${kind}`).join("")}`;
    button.dataset.date = date;
    button.setAttribute("role", "gridcell");
    button.setAttribute("aria-label", `${displayDate(date, { weekday: "long", month: "long", day: "numeric" })}${kinds.includes("period") ? ", period" : ""}${kinds.includes("predicted") ? ", period expected" : ""}${kinds.includes("fertile") ? ", estimated fertile window" : ""}${kinds.includes("logged") ? ", check-in saved" : ""}${kinds.includes("today") ? ", today" : ""}`);
    button.innerHTML = `<span class="day-number">${day}</span><span class="day-markers" aria-hidden="true"><i class="day-marker"></i></span>`;
    grid.append(button);
  }
}

function logForDate(date) {
  return data.logs.find((log) => log.date === date);
}

function openLog(date) {
  selectedDate = parseDate(date) ? date : localDateString();
  const log = logForDate(selectedDate);
  const form = document.querySelector("#log-form");
  form.reset();
  form.elements.date.value = selectedDate;
  document.querySelector("#log-date-label").textContent = displayDate(selectedDate, { weekday: "long", month: "long", day: "numeric", year: "numeric" });
  if (log) {
    for (const key of ["flow", "mood"]) {
      const option = form.querySelector(`[name="${key}"][value="${CSS.escape(log[key] ?? "")}"]`);
      if (option) option.checked = true;
    }
    for (const symptom of log.symptoms ?? []) {
      const option = form.querySelector(`[name="symptoms"][value="${CSS.escape(symptom)}"]`);
      if (option) option.checked = true;
    }
    for (const key of ["energy", "water", "sleep", "note"]) {
      if (log[key] !== undefined && log[key] !== null) form.elements[key].value = log[key];
    }
  }
  document.querySelector("#delete-log-button").hidden = !log;
  updateSupportMessage();
  openModal("log");
}

function careMessage(mood, symptoms) {
  const note = mood && MOOD_NOTES[mood]
    ? MOOD_NOTES[mood].replaceAll("{name}", data.profile.name || HER_NAME)
    : `Whatever you're noticing today, ${data.profile.name || HER_NAME}, you don't have to carry it alone. I'm right here.`;
  const tips = [];
  for (const symptom of symptoms) {
    if (CARE_TIPS[symptom] && !tips.includes(CARE_TIPS[symptom])) tips.push(CARE_TIPS[symptom]);
  }
  const generalTips = ["A sip of water and a little pause can be a kind place to start.", "If it feels right, try a slow stretch or a few minutes of fresh air.", "You can rest without needing to earn it."];
  for (const tip of generalTips) {
    if (tips.length >= 3) break;
    if (!tips.includes(tip)) tips.push(tip);
  }
  return { note, tips: tips.slice(0, 3) };
}

function updateSupportMessage() {
  const form = document.querySelector("#log-form");
  const mood = form.querySelector('[name="mood"]:checked')?.value ?? "";
  const symptoms = [...form.querySelectorAll('[name="symptoms"]:checked')].map((input) => input.value);
  const support = document.querySelector("#support-message");
  if (!mood && !symptoms.length) {
    support.hidden = true;
    support.replaceChildren();
    return;
  }
  const { note, tips } = careMessage(mood, symptoms);
  const paragraph = document.createElement("p");
  paragraph.textContent = note;
  const list = document.createElement("ul");
  for (const tip of tips) {
    const item = document.createElement("li");
    item.textContent = tip;
    list.append(item);
  }
  support.replaceChildren(paragraph, list);
  support.hidden = false;
}

function saveLog(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const formData = new FormData(form);
  const date = String(formData.get("date") ?? "");
  if (!parseDate(date)) {
    announce("That date doesn't look right. Please choose a valid day.", true);
    return;
  }
  const log = {
    date,
    flow: String(formData.get("flow") ?? ""),
    mood: String(formData.get("mood") ?? ""),
    symptoms: formData.getAll("symptoms").map(String),
    energy: formData.get("energy") ? Number(formData.get("energy")) : null,
    water: formData.get("water") ? Number(formData.get("water")) : null,
    sleep: formData.get("sleep") ? Number(formData.get("sleep")) : null,
    note: String(formData.get("note") ?? "").trim(),
  };
  data.logs = [...data.logs.filter((item) => item.date !== date), log].sort((a, b) => a.date.localeCompare(b.date));
  saveData("Your check-in is safely tucked away on this device ♡");
  closeModal();
  renderAll();
}

function deleteLog() {
  const date = document.querySelector("#log-form").elements.date.value;
  data.logs = data.logs.filter((log) => log.date !== date);
  saveData("That check-in has been removed.");
  closeModal();
  renderAll();
}

function renderInsights() {
  const starts = sortedPeriodStarts();
  const lengths = starts.slice(1).map((date, index) => ({ start: starts[index], length: daysBetween(starts[index], date) }));
  const average = lengths.length ? Math.round(lengths.reduce((sum, item) => sum + item.length, 0) / lengths.length) : data.profile.cycleLength;
  const shortest = lengths.length ? Math.min(...lengths.map((item) => item.length)) : "—";
  const longest = lengths.length ? Math.max(...lengths.map((item) => item.length)) : "—";
  const endedLengths = starts.flatMap((start, index) => {
    const followingStart = starts[index + 1] ?? "9999-12-31";
    const end = data.periodEnds.filter((date) => date >= start && date < followingStart).sort()[0];
    return end ? [{ start, length: daysBetween(start, end) + 1 }] : [];
  });
  const averagePeriod = endedLengths.length ? `${Math.round(endedLengths.reduce((sum, item) => sum + item.length, 0) / endedLengths.length)} days` : `${data.profile.periodLength} days`;
  const statValues = [
    ["Average cycle", lengths.length ? `${average} days` : "—", lengths.length ? "from your logged cycles" : "after two period starts"],
    ["Shortest", lengths.length ? `${shortest} days` : "—", "logged cycle"],
    ["Longest", lengths.length ? `${longest} days` : "—", "logged cycle"],
    ["Average period", averagePeriod, endedLengths.length ? "from your logged periods" : "estimated length"],
  ];
  const stats = document.querySelector("#insight-stats");
  stats.replaceChildren();
  for (const [label, value, note] of statValues) {
    const card = document.createElement("article");
    card.className = "card stat-card";
    const eyebrow = document.createElement("p");
    eyebrow.className = "eyebrow";
    eyebrow.textContent = label;
    const strong = document.createElement("strong");
    strong.className = "stat-value";
    strong.textContent = value;
    const small = document.createElement("span");
    small.className = "stat-unit";
    small.textContent = note;
    card.append(eyebrow, strong, small);
    stats.append(card);
  }

  const chart = document.querySelector("#cycle-chart");
  chart.replaceChildren();
  const recent = lengths.slice(-6);
  const maxLength = Math.max(45, ...recent.map((item) => item.length));
  for (const item of recent) {
    const column = document.createElement("div");
    column.className = "chart-column";
    const label = document.createElement("span");
    label.className = "chart-day";
    label.textContent = `${item.length}d`;
    const bar = document.createElement("span");
    bar.className = "chart-bar";
    bar.style.height = `${Math.max(14, (item.length / maxLength) * 112)}px`;
    bar.setAttribute("role", "img");
    bar.setAttribute("aria-label", `Cycle length ${item.length} days`);
    const date = document.createElement("span");
    date.className = "chart-label";
    date.textContent = displayDate(item.start, { month: "short" });
    column.append(label, bar, date);
    chart.append(column);
  }
  document.querySelector("#chart-caption").textContent = recent.length
    ? "Cycle lengths can vary from month to month; these notes are just for you."
    : "Once you have logged a few period starts, your cycle lengths will appear here.";

  const counts = new Map();
  for (const log of data.logs) for (const symptom of log.symptoms ?? []) counts.set(symptom, (counts.get(symptom) ?? 0) + 1);
  const symptomContainer = document.querySelector("#symptom-insights");
  symptomContainer.replaceChildren();
  const sortedSymptoms = [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 6);
  if (!sortedSymptoms.length) {
    const empty = document.createElement("p");
    empty.className = "empty-insight";
    empty.textContent = "Your check-ins will gently build a picture here.";
    symptomContainer.append(empty);
  } else {
    const maxCount = sortedSymptoms[0][1];
    for (const [symptom, count] of sortedSymptoms) {
      const row = document.createElement("div");
      row.className = "symptom-row";
      const label = document.createElement("span");
      label.textContent = symptom;
      const track = document.createElement("span");
      track.className = "symptom-track";
      const bar = document.createElement("span");
      bar.style.width = `${Math.max(12, Math.round((count / maxCount) * 100))}%`;
      track.append(bar);
      const value = document.createElement("strong");
      value.textContent = String(count);
      row.append(label, track, value);
      symptomContainer.append(row);
    }
  }

  const history = document.querySelector("#cycle-history");
  history.replaceChildren();
  const recentStarts = starts.slice(-6).reverse();
  if (!recentStarts.length) {
    const empty = document.createElement("p");
    empty.className = "empty-insight";
    empty.textContent = "Your cycle history will show here when you're ready.";
    history.append(empty);
  } else {
    for (const [index, start] of recentStarts.entries()) {
      const originalIndex = starts.indexOf(start);
      const length = starts[originalIndex + 1] ? `${daysBetween(start, starts[originalIndex + 1])} day cycle` : "most recent";
      const row = document.createElement("div");
      row.className = "history-row";
      const date = document.createElement("span");
      date.textContent = displayDate(start, { month: "short", day: "numeric", year: "numeric" });
      const detail = document.createElement("span");
      detail.textContent = index === 0 && !starts[originalIndex + 1] ? "most recent" : length;
      row.append(date, detail);
      history.append(row);
    }
  }
}

function renderSettings() {
  const form = document.querySelector("#settings-form");
  form.elements.name.value = data.profile.name;
  form.elements.lastPeriodStart.value = data.profile.lastPeriodStart || sortedPeriodStarts().at(-1) || "";
  form.elements.cycleLength.value = data.profile.cycleLength;
  form.elements.periodLength.value = data.profile.periodLength;
  form.elements.lastPeriodStart.max = localDateString();
  document.querySelector("#reminder-toggle").checked = Boolean(data.settings.reminders);
  const status = document.querySelector("#reminder-status");
  if (typeof Notification === "undefined") status.textContent = "Notifications aren't available in this browser.";
  else if (Notification.permission === "denied") status.textContent = "Notifications are blocked in your browser settings.";
  else if (data.settings.reminders) status.textContent = "I'll check when you open the app. It works best when installed on your home screen.";
  else status.textContent = "Nothing will be sent unless you choose to turn this on.";
}

function saveProfile(event) {
  event.preventDefault();
  const form = event.currentTarget;
  if (!form.reportValidity()) return;
  const formData = new FormData(form);
  const name = String(formData.get("name") ?? "").trim();
  const start = String(formData.get("lastPeriodStart") ?? "");
  const cycleLength = Number(formData.get("cycleLength"));
  const periodLength = Number(formData.get("periodLength"));
  if (!name || (start && (!parseDate(start) || start > localDateString())) || cycleLength < 21 || cycleLength > 45 || periodLength < 2 || periodLength > 10) {
    announce("Please check the name and a past period date, and choose a cycle of 21–45 days and period of 2–10 days.", true);
    return;
  }
  const previous = data.profile.lastPeriodStart || sortedPeriodStarts().at(-1);
  if (start && start !== previous) {
    if (previous) data.periodStarts = data.periodStarts.filter((date) => date !== previous);
    data.periodStarts = [...new Set([...data.periodStarts, start])].sort();
  } else if (!start && previous) {
    data.periodStarts = data.periodStarts.filter((date) => date !== previous);
  }
  data.profile = { name, lastPeriodStart: start, cycleLength, periodLength };
  data.onboardingComplete = true;
  saveData("Your rhythm is saved. You can change it anytime ♡");
  replaceNames();
  renderAll();
  if (activeModal === "onboarding") closeModal();
}

function validateImportedData(input) {
  const candidate = input?.data ?? input;
  if (!candidate || candidate.version !== 1 || !candidate.profile || !Array.isArray(candidate.periodStarts) || !Array.isArray(candidate.periodEnds) || !Array.isArray(candidate.logs) || !candidate.settings) {
    throw new TypeError("This file isn't a Nicole app backup.");
  }
  const { profile } = candidate;
  if (typeof profile.name !== "string" || !profile.name.trim() || !Number.isInteger(profile.cycleLength) || profile.cycleLength < 21 || profile.cycleLength > 45 || !Number.isInteger(profile.periodLength) || profile.periodLength < 2 || profile.periodLength > 10 || (profile.lastPeriodStart && (!parseDate(profile.lastPeriodStart) || profile.lastPeriodStart > localDateString()))) {
    throw new TypeError("The backup has an invalid name, date, or cycle length.");
  }
  if (![...candidate.periodStarts, ...candidate.periodEnds].every((date) => parseDate(date) && date <= localDateString())) {
    throw new TypeError("The backup contains a period date that isn't valid.");
  }
  const logValues = new Set(["none", "spotting", "light", "medium", "heavy"]);
  const moodValues = new Set(["", "happy", "calm", "okay", "low", "anxious", "irritable"]);
  if (!candidate.logs.every((log) => log && parseDate(log.date) && typeof log.note === "string" && Array.isArray(log.symptoms) && log.symptoms.every((symptom) => typeof symptom === "string") && (log.flow === "" || logValues.has(log.flow)) && moodValues.has(log.mood ?? ""))) {
    throw new TypeError("The backup contains a check-in that isn't valid.");
  }
  if (typeof candidate.settings.reminders !== "boolean") throw new TypeError("The backup has invalid reminder settings.");
  return {
    ...emptyData(),
    ...candidate,
    profile: { ...candidate.profile, name: profile.name.trim() },
    settings: { reminders: candidate.settings.reminders, reminderSent: Array.isArray(candidate.settings.reminderSent) ? candidate.settings.reminderSent.filter((date) => parseDate(date)) : [] },
    periodStarts: [...new Set(candidate.periodStarts)].sort(),
    periodEnds: [...new Set(candidate.periodEnds)].sort(),
    logs: candidate.logs,
  };
}

async function importBackup(file) {
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const imported = validateImportedData(parsed);
    const previousData = data;
    data = imported;
    if (saveData()) {
      replaceNames();
      renderAll();
      announce("Your backup is back where it belongs ♡");
    } else {
      data = previousData;
    }
  } catch (error) {
    announce(error instanceof SyntaxError ? "I couldn't read that file as JSON. Please choose a Nicole backup." : error.message, true);
  }
}

function exportBackup() {
  try {
    const backup = new Blob([JSON.stringify({ app: "Nicole", version: 1, exportedAt: new Date().toISOString(), data }, null, 2)], { type: "application/json" });
    const url = URL.createObjectURL(backup);
    const link = document.createElement("a");
    link.href = url;
    link.download = `nicole-rhythm-backup-${localDateString()}.json`;
    document.body.append(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
    announce("Your private backup is ready to save ♡");
  } catch {
    announce("I couldn't create the backup just now. Please try again.", true);
  }
}

function resetAllData() {
  if (!safeLocalRemove(STORAGE_KEY)) return;
  data = emptyData();
  document.querySelector("#reset-confirm").hidden = true;
  renderAll();
  announce("A fresh start. Your saved notes have been removed from this device.");
}

async function toggleReminders(event) {
  if (!event.currentTarget.checked) {
    data.settings.reminders = false;
    saveData("Reminders are off. You can turn them back on anytime.");
    renderSettings();
    return;
  }
  if (typeof Notification === "undefined") {
    event.currentTarget.checked = false;
    announce("Notifications aren't available in this browser, but the rest of the app still works beautifully.", true);
    return;
  }
  try {
    const permission = Notification.permission === "default" ? await Notification.requestPermission() : Notification.permission;
    if (permission !== "granted") {
      event.currentTarget.checked = false;
      data.settings.reminders = false;
      saveData();
      announce(permission === "denied" ? "Notifications are blocked in browser settings. No reminders have been set." : "No problem, reminders will stay off.", true);
      renderSettings();
      return;
    }
    data.settings.reminders = true;
    saveData("Gentle reminders are on. I'll check when you open the app ♡");
    renderSettings();
    checkReminder();
  } catch {
    event.currentTarget.checked = false;
    data.settings.reminders = false;
    saveData();
    announce("I couldn't turn on notifications. You can keep using every other part of the app.", true);
    renderSettings();
  }
}

async function checkReminder() {
  if (!data.settings.reminders || typeof Notification === "undefined" || Notification.permission !== "granted") return;
  const prediction = cyclePrediction();
  if (!prediction.hasData || (prediction.daysUntilPeriod !== 2 && prediction.daysUntilPeriod !== 1)) return;
  const today = localDateString();
  if (data.settings.reminderSent.includes(today)) return;
  const tomorrow = prediction.daysUntilPeriod === 1;
  const title = tomorrow ? "A gentle note for tomorrow ♡" : "A little heads-up, Nicole ♡";
  const body = tomorrow ? "Your period is expected tomorrow. Take whatever you need, and remember Joram is here." : "Your period may be about two days away. There's no rush to do anything; just a little reminder.";
  try {
    if (serviceWorkerRegistration?.showNotification) {
      await serviceWorkerRegistration.showNotification(title, { body, icon: "./assets/icon-192.png", badge: "./assets/icon-192.png", tag: `period-reminder-${today}`, data: { url: "./" } });
    } else {
      new Notification(title, { body, icon: "./assets/icon-192.png", tag: `period-reminder-${today}` });
    }
    data.settings.reminderSent = [...data.settings.reminderSent, today].slice(-60);
    saveData();
  } catch {
    announce("I couldn't show today's reminder. It will try again when you next open the app.", true);
  }
}

function updateInstallHint() {
  const hint = document.querySelector("#install-hint");
  const copy = document.querySelector("#install-copy");
  const button = document.querySelector("#install-button");
  const standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true;
  if (standalone) {
    hint.hidden = true;
    return;
  }
  const userAgent = navigator.userAgent;
  const isIOS = /iPad|iPhone|iPod/.test(userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  const isSafari = /Safari/.test(userAgent) && !/CriOS|FxiOS|EdgiOS|OPiOS/.test(userAgent);
  if (installPrompt) {
    hint.hidden = false;
    copy.textContent = "Add Nicole to your home screen for a cosy, app-like space that is easy to find.";
    button.hidden = false;
  } else if (isIOS && isSafari) {
    hint.hidden = false;
    copy.textContent = "In Safari, tap Share, then “Add to Home Screen” to keep this little corner close.";
    button.hidden = true;
  } else {
    hint.hidden = true;
  }
}

function setupServiceWorker() {
  if (!("serviceWorker" in navigator)) return;
  navigator.serviceWorker.register("./sw.js", { scope: "./" }).then((registration) => {
    serviceWorkerRegistration = registration;
    registration.update().catch(() => announce("I couldn't check for an app update just now. Your saved information is safe.", true));
    checkReminder();
  }).catch(() => announce("Offline install isn't available right now, but you can still use the app online.", true));
}

function setupInstallPrompt() {
  window.addEventListener("beforeinstallprompt", (event) => {
    event.preventDefault();
    installPrompt = event;
    updateInstallHint();
  });
  window.addEventListener("appinstalled", () => {
    installPrompt = null;
    updateInstallHint();
    announce("Nicole is now tucked onto your home screen ♡");
  });
  document.querySelector("#install-button").addEventListener("click", async () => {
    if (!installPrompt) return;
    try {
      await installPrompt.prompt();
      await installPrompt.userChoice;
      installPrompt = null;
      updateInstallHint();
    } catch {
      announce("The install prompt didn't open. You can still add the app from your browser menu.", true);
    }
  });
}

function initializeEvents() {
  document.querySelectorAll("[data-key]").forEach((button) => button.addEventListener("click", () => {
    const code = elements.unlockCode.value;
    const key = button.dataset.key;
    if (key === "clear") elements.unlockCode.value = code.slice(0, -1);
    else if (code.length < 8) elements.unlockCode.value = `${code}${key}`;
    elements.unlockCode.focus();
  }));
  elements.unlockForm.addEventListener("submit", (event) => { event.preventDefault(); unlock(); });
  elements.unlockCode.addEventListener("input", () => { elements.unlockCode.value = elements.unlockCode.value.replace(/\D/g, "").slice(0, 8); });
  document.querySelectorAll("[data-view]").forEach((button) => button.addEventListener("click", () => setView(button.dataset.view)));
  document.querySelector("#period-start-button").addEventListener("click", markPeriodStarted);
  document.querySelector("#period-end-button").addEventListener("click", markPeriodEnded);
  document.querySelector("#log-today-button").addEventListener("click", () => openLog(localDateString()));
  document.querySelector("#open-today-log").addEventListener("click", () => openLog(localDateString()));
  document.querySelector("#calendar-log-today").addEventListener("click", () => openLog(localDateString()));
  document.querySelector("#month-previous").addEventListener("click", () => moveMonth(-1));
  document.querySelector("#month-next").addEventListener("click", () => moveMonth(1));
  document.querySelector("#calendar-grid").addEventListener("click", (event) => {
    const day = event.target.closest("[data-date]");
    if (day) openLog(day.dataset.date);
  });
  document.querySelector("#calendar-grid").addEventListener("pointerdown", (event) => { calendarPointerX = event.clientX; });
  document.querySelector("#calendar-grid").addEventListener("pointerup", (event) => {
    if (calendarPointerX === null) return;
    const delta = event.clientX - calendarPointerX;
    calendarPointerX = null;
    if (Math.abs(delta) > 65) moveMonth(delta < 0 ? 1 : -1);
  });
  document.querySelector("#log-form").addEventListener("submit", saveLog);
  document.querySelector("#log-form").addEventListener("change", updateSupportMessage);
  document.querySelector("#delete-log-button").addEventListener("click", deleteLog);
  document.querySelector("#settings-form").addEventListener("submit", saveProfile);
  document.querySelector("#onboarding-form").addEventListener("submit", saveProfile);
  document.querySelector("#view-dedication-button").addEventListener("click", openDedication);
  document.querySelector("#reminder-toggle").addEventListener("change", toggleReminders);
  document.querySelector("#export-button").addEventListener("click", exportBackup);
  document.querySelector("#import-button").addEventListener("click", () => document.querySelector("#import-file").click());
  document.querySelector("#import-file").addEventListener("change", (event) => {
    importBackup(event.currentTarget.files?.[0]);
    event.currentTarget.value = "";
  });
  document.querySelector("#reset-button").addEventListener("click", () => { document.querySelector("#reset-confirm").hidden = false; });
  document.querySelector("#confirm-reset").addEventListener("click", resetAllData);
  document.querySelector("#cancel-reset").addEventListener("click", () => { document.querySelector("#reset-confirm").hidden = true; });
  elements.backdrop.addEventListener("click", (event) => {
    if (event.target === elements.backdrop) closeModal();
    if (event.target.closest(".close-modal")) closeModal();
  });
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && activeModal && activeModal !== "onboarding") closeModal();
  });
  updateInstallHint();
  window.addEventListener("resize", updateInstallHint);
}

function moveMonth(offset) {
  const month = new Date(selectedYear, selectedMonth - 1 + offset, 1, 12);
  selectedMonth = month.getMonth() + 1;
  selectedYear = month.getFullYear();
  renderCalendar();
}

function initialize() {
  initializeEvents();
  setupInstallPrompt();
  setupServiceWorker();
  const isUnlocked = safeSessionGet(SESSION_KEY) === "yes";
  if (isUnlocked) showApp();
}

initialize();
