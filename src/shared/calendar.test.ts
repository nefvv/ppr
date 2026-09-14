import { describe, expect, it } from 'vitest';
import {
  getBavariaWideHolidays,
  getDaysUntil,
  getSubtractedPublicHolidays,
  getUpcomingHoliday,
  getUpcomingLeave,
  getWorkdayYearSummary,
  getWorkdaySummary,
  getYearSummary,
} from './calendar';

describe('Bavaria-wide holiday rules', () => {
  it('includes the approved first-release set in a common year', () => {
    const holidays = getBavariaWideHolidays(2026);

    expect(holidays).toHaveLength(12);
    expect(holidays.map((holiday) => holiday.id)).toContain('epiphany');
    expect(holidays.find((holiday) => holiday.id === 'corpus-christi')?.date).toBe('2026-06-04');
    expect(holidays.map((holiday) => holiday.id)).not.toContain('assumption-day');
    expect(holidays.map((holiday) => holiday.id)).not.toContain('augsburg-peace-festival');
  });

  it('calculates movable holidays in a leap year', () => {
    const holidays = getBavariaWideHolidays(2024);

    expect(holidays.find((holiday) => holiday.id === 'good-friday')?.date).toBe('2024-03-29');
    expect(holidays.find((holiday) => holiday.id === 'whit-monday')?.date).toBe('2024-05-20');
  });
});

describe('year progress', () => {
  it('counts today as remaining and maintains the yearly invariant', () => {
    const summary = getYearSummary('2026-09-01');

    expect(summary.elapsedDays).toBe(243);
    expect(summary.remainingDays).toBe(122);
    expect(summary.elapsedDays + summary.remainingDays).toBe(365);
  });

  it('handles leap day deterministically', () => {
    const summary = getYearSummary('2024-02-29');

    expect(summary.daysInYear).toBe(366);
    expect(summary.remainingDays).toBe(307);
  });

  it('calculates an inclusive workday ratio from the same exclusions as the countdown', () => {
    const summary = getWorkdayYearSummary(
      '2026-09-01',
      [{ id: 'leave', start: '2026-09-03', end: '2026-09-04' }],
      [{ id: 'closure', start: '2026-12-31', end: '2026-12-31' }],
    );

    expect(summary.elapsedWorkdays + summary.remainingWorkdays).toBe(summary.workdaysInYear);
    expect(summary.remainingWorkdays).toBe(getWorkdaySummary(
      '2026-09-01',
      [{ id: 'leave', start: '2026-09-03', end: '2026-09-04' }],
      [{ id: 'closure', start: '2026-12-31', end: '2026-12-31' }],
    ).workdaysRemaining);
  });
});

describe('workday and holiday countdowns', () => {
  it('does not double-subtract overlapping personal leave', () => {
    const summary = getWorkdaySummary('2026-12-21', [
      { id: 'winter-break', start: '2026-12-23', end: '2026-12-28', label: 'Winter break' },
      { id: 'overlap', start: '2026-12-24', end: '2026-12-29', label: 'Extension' },
    ]);

    expect(summary.weekdaysRemaining).toBe(9);
    expect(summary.publicHolidaysExcluded).toBe(1);
    expect(summary.personalDaysExcluded).toBe(4);
    expect(summary.workdaysRemaining).toBe(4);
  });

  it('returns a current holiday with a zero-day countdown', () => {
    const holiday = getUpcomingHoliday('2026-12-25');

    expect(holiday.id).toBe('christmas-day');
    expect(getDaysUntil('2026-12-25', holiday.date)).toBe(0);
  });

  it('skips upcoming public holidays that fall on weekends', () => {
    const holiday = getUpcomingHoliday('2026-09-01');

    expect(holiday).toEqual(expect.objectContaining({ id: 'christmas-day', date: '2026-12-25' }));
  });

  it('finds the nearest personal vacation and treats an ongoing range as today', () => {
    const leave = getUpcomingLeave('2026-09-01', [
      { id: 'past', start: '2026-08-20', end: '2026-08-21' },
      { id: 'ongoing', start: '2026-08-30', end: '2026-09-03', label: 'Summer leave' },
      { id: 'future', start: '2026-09-10', end: '2026-09-12' },
    ]);

    expect(leave).toEqual(expect.objectContaining({ id: 'ongoing' }));
    expect(getDaysUntil('2026-09-01', leave!.start < '2026-09-01' ? '2026-09-01' : leave!.start)).toBe(0);
  });

  it('lists exactly the holidays subtracted from the 2026 workday total', () => {
    const holidays = getSubtractedPublicHolidays('2026-09-01');

    expect(holidays).toEqual([
      expect.objectContaining({ id: 'christmas-day', date: '2026-12-25' }),
    ]);
  });

  it('subtracts company holidays before overlapping personal leave', () => {
    const summary = getWorkdaySummary(
      '2026-12-21',
      [{ id: 'personal-leave', start: '2026-12-24', end: '2026-12-24' }],
      [{ id: 'company-closure', start: '2026-12-24', end: '2026-12-24', label: 'Company closure' }],
    );

    expect(summary.publicHolidaysExcluded).toBe(1);
    expect(summary.companyHolidaysExcluded).toBe(1);
    expect(summary.personalDaysExcluded).toBe(0);
    expect(summary.workdaysRemaining).toBe(7);
  });
});