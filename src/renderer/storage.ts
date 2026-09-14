import type { LeaveRecord } from '../shared/calendar';

export type Language = 'de' | 'en' | 'ja';

export interface AppData {
  version: 2;
  language: Language;
  leaveRecords: LeaveRecord[];
  companyHolidayRecords: LeaveRecord[];
}

const storageKey = 'ppr-data';
const defaultData = (): AppData => ({ version: 2, language: 'de', leaveRecords: [], companyHolidayRecords: [] });

function isIsoDate(value: unknown): value is LeaveRecord['start'] {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const [year, month, day] = value.split('-').map(Number);
  const parsed = new Date(Date.UTC(year, month - 1, day));
  return parsed.getUTCFullYear() === year && parsed.getUTCMonth() === month - 1 && parsed.getUTCDate() === day;
}

function save(data: AppData): AppData {
  localStorage.setItem(storageKey, JSON.stringify(data));
  return data;
}

export function saveLocal(data: AppData): AppData {
  return save(data);
}

export function parseAppData(candidate: unknown): AppData {
  const source = (candidate ?? {}) as Partial<AppData>;
  return {
    version: 2,
    language: source.language === 'en' || source.language === 'ja' ? source.language : 'de',
    leaveRecords: readRecords(source.leaveRecords),
    companyHolidayRecords: readRecords(source.companyHolidayRecords),
  };
}

export function loadData(): AppData {
  const raw = localStorage.getItem(storageKey);
  if (!raw) {
    return defaultData();
  }

  try {
    return parseAppData(JSON.parse(raw));
  } catch {
    return defaultData();
  }
}

function readRecords(records: unknown): LeaveRecord[] {
  return Array.isArray(records)
    ? records.filter(
        (record): record is LeaveRecord =>
          typeof record?.id === 'string' && isIsoDate(record.start) && isIsoDate(record.end) && record.start <= record.end,
      )
    : [];
}

export function addLeave(data: AppData, input: Omit<LeaveRecord, 'id'>): AppData {
  if (!isIsoDate(input.start) || !isIsoDate(input.end) || input.start > input.end) {
    throw new Error('Invalid leave date range.');
  }

  const label = input.label?.trim().slice(0, 80);
  return save({
    ...data,
    leaveRecords: [...data.leaveRecords, { id: crypto.randomUUID(), start: input.start, end: input.end, ...(label ? { label } : {}) }],
  });
}

export function deleteLeave(data: AppData, id: string): AppData {
  return save({ ...data, leaveRecords: data.leaveRecords.filter((leave) => leave.id !== id) });
}

export function addCompanyHoliday(data: AppData, input: Omit<LeaveRecord, 'id'>): AppData {
  if (!isIsoDate(input.start) || !isIsoDate(input.end) || input.start > input.end) {
    throw new Error('Invalid company holiday date range.');
  }

  const label = input.label?.trim().slice(0, 80);
  return save({
    ...data,
    companyHolidayRecords: [
      ...data.companyHolidayRecords,
      { id: crypto.randomUUID(), start: input.start, end: input.end, ...(label ? { label } : {}) },
    ],
  });
}

export function deleteCompanyHoliday(data: AppData, id: string): AppData {
  return save({ ...data, companyHolidayRecords: data.companyHolidayRecords.filter((holiday) => holiday.id !== id) });
}

export function setLanguage(data: AppData, language: Language): AppData {
  return save({ ...data, language });
}