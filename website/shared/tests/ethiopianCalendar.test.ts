import { describe, expect, it } from 'vitest';
import {
  ethiopianPartsToIso,
  formatEthiopianDateLocalized,
  formatIsoToEthiopian,
  generateEthiopianMonthGrid,
  getBahireHasabSummary,
  getOrthodoxDayFeasts,
  getOrthodoxFastingForDate,
  isoStringToEthiopianDate,
} from '../src/index.js';

describe('Ethiopian Calendar Utilities (Kenat)', () => {
  it('formats dates cleanly in Amharic (standard & Geez) and English without language leakage', () => {
    const sample = { year: 2019, month: 3, day: 21 };

    const amStandard = formatEthiopianDateLocalized(sample, 'am');
    expect(amStandard).toBe('ኅዳር 21 2019 ዓ.ም.');

    const amGeez = formatEthiopianDateLocalized(sample, 'am', { useGeez: true });
    expect(amGeez).toBe('ኅዳር ፳፩ ፳፻፲፱ ዓ.ም.');

    const amWithWeekday = formatEthiopianDateLocalized(sample, 'am', {
      includeWeekday: true,
    });
    expect(amWithWeekday).toBe('ሰኞ፣ ኅዳር 21 2019 ዓ.ም.');

    const en = formatEthiopianDateLocalized(sample, 'en', {
      includeWeekday: true,
    });
    expect(en).toBe('Monday, Hidar 21, 2019 E.C.');
  });

  it('handles Gregorian ISO roundtrips accurately including Pagume leap years', () => {
    const { gregorianIsoDate, isoTimestamp } = ethiopianPartsToIso(2019, 3, 21);
    expect(gregorianIsoDate).toBe('2026-11-30');
    expect(isoTimestamp).toBe('2026-11-30T09:00:00.000Z');
    expect(isoStringToEthiopianDate(gregorianIsoDate)).toEqual({
      year: 2019,
      month: 3,
      day: 21,
    });
    expect(formatIsoToEthiopian(isoTimestamp, 'am')).toBe('ኅዳር 21 2019 ዓ.ም.');

    // Pagume leap year 2019 has 6 days
    const pagume6 = ethiopianPartsToIso(2019, 13, 6);
    expect(pagume6.gregorianIsoDate).toBe('2027-09-11');
    expect(() => ethiopianPartsToIso(2018, 13, 6)).toThrow();
  });

  it('computes Bahire Hasab feasts, fasting periods, and Orthodox commemorations', () => {
    const bh = getBahireHasabSummary(2019);
    expect(bh.isLeapYear).toBe(true);
    expect(bh.movableFeasts.some((f) => f.key === 'fasika')).toBe(true);
    expect(bh.movableFeasts.some((f) => f.key === 'nineveh')).toBe(true);

    // Hidar 21, 2019 falls within Tsome Nebiyat (Hidar 15 - Tahsas 28)
    const fast = getOrthodoxFastingForDate(2019, 3, 21);
    expect(fast).not.toBeNull();

    // 17th St. Stephen & 27th Medhanealem
    expect(getOrthodoxDayFeasts(2019, 3, 17).some((b) => b.key === 'st-stephen')).toBe(
      true,
    );
    expect(
      getOrthodoxDayFeasts(2019, 3, 27).some((b) => b.key === 'medhanealem'),
    ).toBe(true);

    // Grid generation for Pagume 2019 yields 6 day cells
    const pagumeGrid = generateEthiopianMonthGrid(2019, 13, 'am');
    expect(pagumeGrid.monthNameAm).toBe('ጳጉሜን');
    expect(pagumeGrid.daysInMonth).toBe(6);
    expect(pagumeGrid.cells.filter(Boolean)).toHaveLength(6);
  });
});
