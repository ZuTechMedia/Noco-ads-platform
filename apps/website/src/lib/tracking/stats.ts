export const EVENT_TYPES = ["SCAN", "PAGE_VIEW", "CALL_CLICK", "WEBSITE_CLICK", "DIRECTION_CLICK"] as const;

export type EventName = (typeof EVENT_TYPES)[number];

export function isEventType(value: string): value is EventName {
  return (EVENT_TYPES as readonly string[]).includes(value);
}

export function isClientEvent(value: string): value is "CALL_CLICK" | "WEBSITE_CLICK" | "DIRECTION_CLICK" {
  return value === "CALL_CLICK" || value === "WEBSITE_CLICK" || value === "DIRECTION_CLICK";
}

export function dayKey(date: Date, timeZone = "America/Denver") {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function recentDayKeys(days: number, now = new Date(), timeZone = "America/Denver") {
  const keys: string[] = [];
  for (let index = days - 1; index >= 0; index -= 1) {
    const key = dayKey(new Date(now.getTime() - index * 24 * 60 * 60 * 1000), timeZone);
    if (!keys.includes(key)) keys.push(key);
  }
  return keys;
}

export type DayStat = {
  date: string;
  scans: number;
  views: number;
  calls: number;
  websiteClicks: number;
  directionClicks: number;
  total: number;
};

export type Stats = {
  scans: number;
  views: number;
  calls: number;
  websiteClicks: number;
  directionClicks: number;
  byDay: DayStat[];
  topDays: { date: string; total: number }[];
};

function emptyDay(date: string): DayStat {
  return { date, scans: 0, views: 0, calls: 0, websiteClicks: 0, directionClicks: 0, total: 0 };
}

export function aggregateEvents(
  events: { type: string; occurredAt: Date }[],
  dayKeys: string[],
  timeZone = "America/Denver",
): Stats {
  const byDay = new Map(dayKeys.map((date) => [date, emptyDay(date)]));
  const totals = emptyDay("total");
  for (const event of events) {
    const key = dayKey(event.occurredAt, timeZone);
    const bucket = byDay.get(key);
    if (!bucket) continue;
    add(bucket, event.type);
    add(totals, event.type);
  }
  const days = dayKeys.map((date) => byDay.get(date) ?? emptyDay(date));
  const topDays = [...days]
    .filter((day) => day.total > 0)
    .sort((a, b) => b.total - a.total || a.date.localeCompare(b.date))
    .slice(0, 3)
    .map((day) => ({ date: day.date, total: day.total }));
  return {
    scans: totals.scans,
    views: totals.views,
    calls: totals.calls,
    websiteClicks: totals.websiteClicks,
    directionClicks: totals.directionClicks,
    byDay: days,
    topDays,
  };
}

function add(bucket: DayStat, type: string) {
  if (type === "SCAN") bucket.scans += 1;
  else if (type === "PAGE_VIEW") bucket.views += 1;
  else if (type === "CALL_CLICK") bucket.calls += 1;
  else if (type === "WEBSITE_CLICK") bucket.websiteClicks += 1;
  else if (type === "DIRECTION_CLICK") bucket.directionClicks += 1;
  else return;
  bucket.total += 1;
}

export function statsToCsv(stats: Stats) {
  const lines = ["date,scans,views,call_clicks,website_clicks,direction_clicks"];
  for (const day of stats.byDay) {
    lines.push([day.date, day.scans, day.views, day.calls, day.websiteClicks, day.directionClicks].join(","));
  }
  return lines.join("\n");
}
