const DATE_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;
const DAY_MS = 86_400_000;

export function parseDate(value) {
  if (typeof value !== "string") return null;
  const match = DATE_PATTERN.exec(value);
  if (!match) return null;
  const [, yearText, monthText, dayText] = match;
  const year = Number(yearText);
  const month = Number(monthText);
  const day = Number(dayText);
  const date = new Date(Date.UTC(year, month - 1, day));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return { year, month, day };
}

export function toDateString({ year, month, day }) {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function ordinal(value) {
  const parts = parseDate(value);
  if (!parts) throw new RangeError(`Invalid calendar date: ${value}`);
  return Date.UTC(parts.year, parts.month - 1, parts.day) / DAY_MS;
}

export function addDays(value, amount) {
  if (!Number.isInteger(amount)) throw new TypeError("Days to add must be an integer");
  const date = new Date(ordinal(value) * DAY_MS + amount * DAY_MS);
  return toDateString({ year: date.getUTCFullYear(), month: date.getUTCMonth() + 1, day: date.getUTCDate() });
}

export function daysBetween(start, end) {
  return ordinal(end) - ordinal(start);
}

export function averageCycleLength(starts, fallback = 28) {
  const sorted = [...new Set((Array.isArray(starts) ? starts : []).filter((date) => parseDate(date)))].sort();
  if (sorted.length < 2) return fallback;
  const intervals = [];
  for (let index = 1; index < sorted.length; index += 1) {
    const length = daysBetween(sorted[index - 1], sorted[index]);
    if (length >= 15 && length <= 90) intervals.push(length);
  }
  if (!intervals.length) return fallback;
  return Math.round(intervals.reduce((sum, length) => sum + length, 0) / intervals.length);
}

export function getCyclePrediction({ lastPeriodStart, cycleStarts = [], cycleLength = 28, periodLength = 5, currentPeriodLength = periodLength, today }) {
  const todayDate = today ?? toDateString({
    year: new Date().getFullYear(),
    month: new Date().getMonth() + 1,
    day: new Date().getDate(),
  });
  if (!parseDate(todayDate)) throw new RangeError("A valid today date is required");
  if (!parseDate(lastPeriodStart)) {
    return { hasData: false, today: todayDate, cycleLength, currentCycleDay: null, nextPeriodDate: null, daysUntilPeriod: null, ovulationDate: null, fertileStart: null, fertileEnd: null, phase: "unknown", isLate: false, periodLength };
  }

  const resolvedLength = averageCycleLength(cycleStarts, cycleLength);
  const elapsedDays = daysBetween(lastPeriodStart, todayDate);
  const currentCycleDay = elapsedDays + 1;
  const nextPeriodDate = addDays(lastPeriodStart, resolvedLength);
  const ovulationDay = Math.max(1, resolvedLength - 14);
  const ovulationDate = addDays(lastPeriodStart, ovulationDay - 1);
  const fertileStart = addDays(ovulationDate, -5);
  const fertileEnd = addDays(ovulationDate, 1);
  const daysUntilPeriod = daysBetween(todayDate, nextPeriodDate);
  let phase = "luteal";
  if (currentCycleDay <= currentPeriodLength) phase = "period";
  else if (currentCycleDay < ovulationDay - 5) phase = "follicular";
  else if (currentCycleDay <= ovulationDay + 1) phase = "fertile";

  return {
    hasData: true,
    today: todayDate,
    cycleLength: resolvedLength,
    currentCycleDay,
    nextPeriodDate,
    daysUntilPeriod,
    ovulationDate,
    fertileStart,
    fertileEnd,
    phase,
    isLate: daysUntilPeriod < 0,
    periodLength,
    currentPeriodLength,
  };
}

export function getCalendarDayTypes({ month, year, prediction, periodStarts = [], logs = [] }) {
  const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
  const startOfMonth = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-01`;
  const endOfMonth = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(daysInMonth).padStart(2, "0")}`;
  const result = {};
  const starts = [...new Set(periodStarts.filter((date) => parseDate(date)))].sort();

  for (let day = 1; day <= daysInMonth; day += 1) {
    const date = `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
    const kinds = [];
    if (date === prediction?.today) kinds.push("today");
    if (logs.includes(date)) kinds.push("logged");
    let activeStart = null;
    for (const periodStart of starts) {
      if (periodStart <= date) activeStart = periodStart;
      else break;
    }
    if (activeStart) {
      const periodDay = daysBetween(activeStart, date) + 1;
      if (periodDay <= (prediction?.periodLength ?? 5)) kinds.push("period");
    }
    if (prediction?.hasData) {
      const lastStart = predictionStartForMonth(prediction, startOfMonth, endOfMonth);
      if (lastStart) {
        const ovulation = addDays(lastStart, prediction.cycleLength - 15);
        const fertileStart = addDays(ovulation, -5);
        const fertileEnd = addDays(ovulation, 1);
        const nextStart = addDays(lastStart, prediction.cycleLength);
        if (date >= fertileStart && date <= fertileEnd) kinds.push("fertile");
        if (date === ovulation) kinds.push("ovulation");
        if (date >= nextStart && daysBetween(nextStart, date) < prediction.periodLength) kinds.push("predicted");
      }
    }
    result[date] = kinds;
  }
  return result;
}

function predictionStartForMonth(prediction, monthStart, monthEnd) {
  const nextStart = addDays(prediction.nextPeriodDate, 0);
  let start = addDays(nextStart, -prediction.cycleLength);
  while (start > monthEnd) start = addDays(start, -prediction.cycleLength);
  while (addDays(start, prediction.cycleLength) < monthStart) start = addDays(start, prediction.cycleLength);
  return start;
}
