export function denverParts(now = new Date()) {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: "America/Denver",
    hourCycle: "h23",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  }).formatToParts(now);
  const get = (type: string) => Number(parts.find((part) => part.type === type)?.value);
  return { year: get("year"), month: get("month"), day: get("day"), hour: get("hour"), minute: get("minute") };
}

export function denverDate(now = new Date()) {
  const parts = denverParts(now);
  return { year: parts.year, month: parts.month, day: parts.day };
}

/** UTC instant of midnight at the start of a Denver calendar day. */
export function denverMidnight(year: number, month: number, day: number) {
  for (const hours of [6, 7]) {
    const date = new Date(Date.UTC(year, month - 1, day, hours, 0, 0, 0));
    const parts = denverParts(date);
    if (parts.year === year && parts.month === month && parts.day === day && parts.hour === 0 && parts.minute === 0) {
      return date;
    }
  }
  throw new Error(`No Denver midnight for ${year}-${month}-${day}`);
}

export function addMonths(year: number, month: number, delta: number) {
  const index = year * 12 + (month - 1) + delta;
  return { year: Math.floor(index / 12), month: (index % 12) + 1 };
}

/** The postcard households are looking at. It flips at midnight starting the 3rd, Denver time. */
export function currentPublication(now = new Date()) {
  const today = denverDate(now);
  if (today.day >= 3) return { year: today.year, month: today.month };
  return addMonths(today.year, today.month, -1);
}

export function bookingWindow(now = new Date()) {
  const current = currentPublication(now);
  return [0, 1, 2, 3].map((delta) => addMonths(current.year, current.month, delta));
}

/** The hold lasts through the Denver 14th and ends at midnight starting the 15th. */
export function commitDeadline(year: number, month: number) {
  return denverMidnight(year, month, 15);
}

/** Print day is the Denver 23rd, through midnight starting the 24th. */
export function printDeadline(year: number, month: number) {
  return denverMidnight(year, month, 24);
}

export function dropDate(year: number, month: number) {
  return denverMidnight(year, month, 3);
}

export function shouldAlertBeforePrint(now = new Date()) {
  const today = denverDate(now);
  return today.day >= 20 && today.day < 23;
}
