import { BIRTHDAY, RELATIONSHIP_START } from "./config.js";
import { addDays, daysBetween, parseDate } from "./prediction-engine.mjs";

const EARLY_MILESTONES = [100, 200, 300, 365, 500, 730, 1000, 1500, 2000];

function dateString(year, month, day) {
  return `${String(year).padStart(4, "0")}-${String(month).padStart(2, "0")}-${String(day).padStart(2, "0")}`;
}

function nextAnnualDate(today, month, day, includeToday = true) {
  const { year } = parseDate(today);
  const thisYear = dateString(year, month, day);
  return thisYear > today || (includeToday && thisYear === today) ? thisYear : dateString(year + 1, month, day);
}

function nextMilestone(elapsedDays) {
  const recorded = EARLY_MILESTONES.find((day) => day > elapsedDays);
  if (recorded) return recorded;
  return Math.max(2500, Math.ceil((elapsedDays + 1) / 500) * 500);
}

export function getSpecialDayContext(today, {
  relationshipStart = RELATIONSHIP_START,
  birthday = BIRTHDAY,
} = {}) {
  if (!parseDate(today) || !parseDate(relationshipStart)) throw new RangeError("Special-day dates must use YYYY-MM-DD.");
  const current = parseDate(today);
  const start = parseDate(relationshipStart);
  const daysTogether = Math.max(0, daysBetween(relationshipStart, today));
  const rawMonths = (current.year - start.year) * 12 + current.month - start.month;
  const monthsTogether = Math.max(0, rawMonths - (current.day < start.day ? 1 : 0));
  const yearsTogether = Math.floor(monthsTogether / 12);
  const anniversaryDate = nextAnnualDate(today, start.month, start.day, today > relationshipStart);
  const birthdayDate = nextAnnualDate(today, birthday.month, birthday.day);
  const daysToAnniversary = daysBetween(today, anniversaryDate);
  const daysToBirthday = daysBetween(today, birthdayDate);
  const birthdayToday = current.month === birthday.month && current.day === birthday.day;
  const anniversaryToday = current.month === start.month && current.day === start.day && today > relationshipStart;
  const age = current.year - birthday.year - (birthdayToday ? 0 : (current.month < birthday.month || (current.month === birthday.month && current.day < birthday.day) ? 1 : 0));
  const milestoneToday = EARLY_MILESTONES.includes(daysTogether)
    || (daysTogether > 2000 && daysTogether % 500 === 0);
  const milestone = milestoneToday ? daysTogether : null;
  const nextMilestoneDay = nextMilestone(daysTogether);
  const nextMilestoneDate = addDays(relationshipStart, nextMilestoneDay);
  const daysToMilestone = daysBetween(today, nextMilestoneDate);
  const monthsaryToday = current.day === start.day && monthsTogether > 0;
  const celebrations = [];
  if (anniversaryToday) celebrations.push("anniversary");
  if (birthdayToday) celebrations.push("birthday");
  if (milestoneToday) celebrations.push("milestone");
  return {
    today,
    relationshipStart,
    daysTogether,
    monthsTogether,
    yearsTogether,
    anniversaryDate,
    daysToAnniversary,
    anniversaryToday,
    birthdayDate,
    daysToBirthday,
    birthdayToday,
    age,
    monthsaryToday,
    milestone,
    nextMilestoneDay,
    nextMilestoneDate,
    daysToMilestone,
    celebrations,
  };
}
