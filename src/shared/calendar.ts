export const BERLIN_TIME_ZONE = 'Europe/Berlin';

export type IsoDate = `${number}-${number}-${number}`;

export interface Holiday {
  id: string;
  nameDe: string;
  nameEn: string;
  date: IsoDate;
}

export interface LeaveRecord {
  id: string;
  start: IsoDate;
  end: IsoDate;
  label?: string;
}

export interface WorkdaySummary {
  weekdaysRemaining: number;
  publicHolidaysExcluded: number;
  companyHolidaysExcluded: number;
  personalDaysExcluded: number;
  workdaysRemaining: number;
}

export interface YearSummary {
  year: number;
  daysInYear: number;
  elapsedDays: number;
  remainingDays: number;
  elapsedPercentage: number;
  remainingPercentage: number;
}

export interface WorkdayYearSummary {
  year: number;
  workdaysInYear: number;
  elapsedWorkdays: number;
  remainingWorkdays: number;
  elapsedPercentage: number;
  remainingPercentage: number;
}

const DAY_IN_MS = 24 * 60 * 60 * 1000;

function asUtcDate(date: IsoDate): Date {
  const [year, month, day] = date.split('-').map(Number);
  const result = new Date(Date.UTC(year, month - 1, day));

  if (
    result.getUTCFullYear() !== year ||
    result.getUTCMonth() !== month - 1 ||
    result.getUTCDate() !== day
  ) {
    throw new Error(`Invalid ISO date: ${date}`);
  }

  return result;
}

function toIsoDate(date: Date): IsoDate {
  return date.toISOString().slice(0, 10) as IsoDate;
}

function addDays(date: IsoDate, days: number): IsoDate {
  const value = asUtcDate(date);
  value.setUTCDate(value.getUTCDate() + days);
  return toIsoDate(value);
}

function dateDifference(start: IsoDate, end: IsoDate): number {
  return Math.round((asUtcDate(end).getTime() - asUtcDate(start).getTime()) / DAY_IN_MS);
}

function fixedDate(year: number, month: number, day: number): IsoDate {
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}` as IsoDate;
}

function easterSunday(year: number): IsoDate {
  const goldenNumber = year % 19;
  const century = Math.floor(year / 100);
  const centuryRemainder = year % 100;
  const leapCorrection = Math.floor(century / 4);
  const correctionRemainder = century % 4;
  const epact = (19 * goldenNumber + century - leapCorrection - Math.floor((century - correctionRemainder + 1) / 3) + 15) % 30;
  const quarter = Math.floor(centuryRemainder / 4);
  const quarterRemainder = centuryRemainder % 4;
  const weekdayCorrection = (32 + 2 * correctionRemainder + 2 * quarter - epact - quarterRemainder) % 7;
  const monthOffset = Math.floor((goldenNumber + 11 * epact + 22 * weekdayCorrection) / 451);
  const month = Math.floor((epact + weekdayCorrection - 7 * monthOffset + 114) / 31);
  const day = ((epact + weekdayCorrection - 7 * monthOffset + 114) % 31) + 1;

  return fixedDate(year, month, day);
}

export function getBavariaWideHolidays(year: number): Holiday[] {
  const easter = easterSunday(year);

  return [
    { id: 'new-year', nameDe: 'Neujahr', nameEn: "New Year's Day", date: fixedDate(year, 1, 1) },
    { id: 'epiphany', nameDe: 'Heilige Drei Koenige', nameEn: 'Epiphany', date: fixedDate(year, 1, 6) },
    { id: 'good-friday', nameDe: 'Karfreitag', nameEn: 'Good Friday', date: addDays(easter, -2) },
    { id: 'easter-monday', nameDe: 'Ostermontag', nameEn: 'Easter Monday', date: addDays(easter, 1) },
    { id: 'labour-day', nameDe: 'Tag der Arbeit', nameEn: 'Labour Day', date: fixedDate(year, 5, 1) },
    { id: 'ascension-day', nameDe: 'Christi Himmelfahrt', nameEn: 'Ascension Day', date: addDays(easter, 39) },
    { id: 'whit-monday', nameDe: 'Pfingstmontag', nameEn: 'Whit Monday', date: addDays(easter, 50) },
    { id: 'corpus-christi', nameDe: 'Fronleichnam', nameEn: 'Corpus Christi', date: addDays(easter, 60) },
    { id: 'german-unity', nameDe: 'Tag der Deutschen Einheit', nameEn: 'German Unity Day', date: fixedDate(year, 10, 3) },
    { id: 'all-saints', nameDe: 'Allerheiligen', nameEn: "All Saints' Day", date: fixedDate(year, 11, 1) },
    { id: 'christmas-day', nameDe: '1. Weihnachtstag', nameEn: 'Christmas Day', date: fixedDate(year, 12, 25) },
    { id: 'boxing-day', nameDe: '2. Weihnachtstag', nameEn: 'Boxing Day', date: fixedDate(year, 12, 26) },
  ];
}

export function getBerlinDate(now: Date = new Date()): IsoDate {
  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: BERLIN_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  });
  const parts = Object.fromEntries(formatter.formatToParts(now).map(({ type, value }) => [type, value]));
  return `${parts.year}-${parts.month}-${parts.day}` as IsoDate;
}

export function getYearSummary(today: IsoDate): YearSummary {
  const year = Number(today.slice(0, 4));
  const nextYear = fixedDate(year + 1, 1, 1);
  const elapsedDays = dateDifference(fixedDate(year, 1, 1), today);
  const remainingDays = dateDifference(today, nextYear);

  return {
    year,
    daysInYear: elapsedDays + remainingDays,
    elapsedDays,
    remainingDays,
    elapsedPercentage: (elapsedDays / (elapsedDays + remainingDays)) * 100,
    remainingPercentage: (remainingDays / (elapsedDays + remainingDays)) * 100,
  };
}

export function getUpcomingHoliday(today: IsoDate): Holiday {
  const year = Number(today.slice(0, 4));
  const holidays = [...getBavariaWideHolidays(year), ...getBavariaWideHolidays(year + 1)];
  const holiday = holidays.find((candidate) => {
    const weekday = asUtcDate(candidate.date).getUTCDay();
    return candidate.date >= today && weekday !== 0 && weekday !== 6;
  });

  if (!holiday) {
    throw new Error('No upcoming holiday found');
  }

  return holiday;
}

export function getUpcomingLeave(today: IsoDate, leaveRecords: LeaveRecord[]): LeaveRecord | undefined {
  return leaveRecords
    .filter((leave) => leave.end >= today)
    .sort((first, second) => first.start.localeCompare(second.start))[0];
}

export function getDaysUntil(today: IsoDate, futureDate: IsoDate): number {
  return dateDifference(today, futureDate);
}

export function getSubtractedPublicHolidays(today: IsoDate): Holiday[] {
  const year = Number(today.slice(0, 4));

  return getBavariaWideHolidays(year).filter((holiday) => {
    const weekday = asUtcDate(holiday.date).getUTCDay();
    return holiday.date >= today && weekday !== 0 && weekday !== 6;
  });
}

export function getLeaveDateSet(leaveRecords: LeaveRecord[]): Set<IsoDate> {
  const dates = new Set<IsoDate>();

  for (const leave of leaveRecords) {
    if (leave.start > leave.end) {
      throw new Error(`Leave end date must not be before its start date: ${leave.id}`);
    }

    for (let date = leave.start; date <= leave.end; date = addDays(date, 1)) {
      dates.add(date);
    }
  }

  return dates;
}

export function getWorkdaySummary(
  today: IsoDate,
  leaveRecords: LeaveRecord[],
  companyHolidayRecords: LeaveRecord[] = [],
): WorkdaySummary {
  const year = Number(today.slice(0, 4));
  const endOfYear = fixedDate(year, 12, 31);
  const holidayDates = new Set(getSubtractedPublicHolidays(today).map((holiday) => holiday.date));
  const companyHolidayDates = getLeaveDateSet(companyHolidayRecords);
  const leaveDates = getLeaveDateSet(leaveRecords);
  const summary: WorkdaySummary = {
    weekdaysRemaining: 0,
    publicHolidaysExcluded: 0,
    companyHolidaysExcluded: 0,
    personalDaysExcluded: 0,
    workdaysRemaining: 0,
  };

  for (let date = today; date <= endOfYear; date = addDays(date, 1)) {
    const weekday = asUtcDate(date).getUTCDay();
    if (weekday === 0 || weekday === 6) {
      continue;
    }

    summary.weekdaysRemaining += 1;
    if (holidayDates.has(date)) {
      summary.publicHolidaysExcluded += 1;
    } else if (companyHolidayDates.has(date)) {
      summary.companyHolidaysExcluded += 1;
    } else if (leaveDates.has(date)) {
      summary.personalDaysExcluded += 1;
    } else {
      summary.workdaysRemaining += 1;
    }
  }

  return summary;
}

export function getWorkdayYearSummary(
  today: IsoDate,
  leaveRecords: LeaveRecord[],
  companyHolidayRecords: LeaveRecord[] = [],
): WorkdayYearSummary {
  const year = Number(today.slice(0, 4));
  const totalWorkdays = getWorkdaySummary(fixedDate(year, 1, 1), leaveRecords, companyHolidayRecords).workdaysRemaining;
  const remainingWorkdays = getWorkdaySummary(today, leaveRecords, companyHolidayRecords).workdaysRemaining;
  const elapsedWorkdays = totalWorkdays - remainingWorkdays;

  return {
    year,
    workdaysInYear: totalWorkdays,
    elapsedWorkdays,
    remainingWorkdays,
    elapsedPercentage: (elapsedWorkdays / totalWorkdays) * 100,
    remainingPercentage: (remainingWorkdays / totalWorkdays) * 100,
  };
}