import { describe, expect, it } from 'vitest';
import {
  ETHIOPIAN_MONTHLY_COMMEMORATIONS,
  getCurrentEthiopianDateInAddisAbaba,
  getEthiopianCalendarDayInfo,
  getMonthlyCommemoration,
} from '../src/index.js';

describe('Daily Ethiopian Orthodox Liturgical Calendar', () => {
  it('resolves Africa/Addis_Ababa timezone accurately across UTC midnight boundaries', () => {
    // 2026-11-27T21:30:00Z is already 2026-11-28 00:30:00 in Africa/Addis_Ababa (UTC+3)
    const addisMidnightRollover = new Date('2026-11-27T21:30:00.000Z');
    const ec = getCurrentEthiopianDateInAddisAbaba(addisMidnightRollover);

    expect(ec.gregorianIsoDate).toBe('2026-11-28');
    // 2026-11-28 is Hidar 19, 2019 E.C. (since Hidar 20, 2019 is Sunday 2026-11-29)
    expect(ec.year).toBe(2019);
    expect(ec.month).toBe(3);
    expect(ec.day).toBe(19);
  });

  it('formats Ethiopian dates in Geez numerals and weekday names accurately', () => {
    // Hidar 18, 2019 -> Friday 2026-11-27
    const info = getEthiopianCalendarDayInfo(2019, 3, 18);
    expect(info.gregorianIsoDate).toBe('2026-11-27');
    expect(info.weekday).toBe(5);
    expect(info.weekdayNameAm).toBe('ዓርብ');
    expect(info.weekdayNameEn).toBe('Friday');
    expect(info.formattedGeezAm).toBe('ኅዳር ፲፰ ፳፻፲፱ ዓ.ም.');
    expect(info.isPatronSaintDay).toBe(false);

    // Day 17 is highlighted as Mahbere patron saint day
    const day17 = getEthiopianCalendarDayInfo(2019, 3, 17);
    expect(day17.isPatronSaintDay).toBe(true);
    expect(day17.defaultCommemoration.amharic).toContain('ቅዱስ እስጢፋኖስ');
  });

  it('provides all 30 built-in Ethiopian monthly commemorations', () => {
    expect(ETHIOPIAN_MONTHLY_COMMEMORATIONS).toHaveLength(30);
    expect(getMonthlyCommemoration(12).amharic).toContain('ቅዱስ ሚካኤል');
    expect(getMonthlyCommemoration(17).isPatronSaint).toBe(true);
    expect(getMonthlyCommemoration(21).amharic).toContain('ማርያም');
    expect(getMonthlyCommemoration(27).amharic).toContain('መድኃኔዓለም');
    expect(getMonthlyCommemoration(29).amharic).toContain('በዓለ ወልድ');
  });
});
