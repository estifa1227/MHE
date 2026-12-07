import { describe, expect, it } from 'vitest';
import Kenat from 'kenat';
import {
  ETHIOPIAN_MONTHS,
  ZIKR_TERA_REFERENCE_DAY,
  ZikrTeraAssignmentSchema,
  calculateZikrTeraDate,
  ethiopianToGregorian,
  formatEthiopianDate,
  generateYearlyZikrTeraSchedule,
  getEthiopianMonthDays,
  gregorianToEthiopian,
  isEthiopianLeapYear,
} from '../src/index.js';

describe('Ethiopian Calendar & Zikr Tera Scheduling Engine', () => {
  it('covers all 7 weekdays for the 17th reference day (Sunday -> 17 .. Monday -> 23)', () => {
    // Search across Ethiopian years 2017-2022 to collect an example for every weekday 0..6
    const samplesByWeekday = new Map<number, { year: number; month: number }>();

    for (let year = 2017; year <= 2022; year += 1) {
      for (let month = 1; month <= 12; month += 1) {
        const weekday = new Kenat({
          year,
          month,
          day: ZIKR_TERA_REFERENCE_DAY,
        }).weekday();
        if (!samplesByWeekday.has(weekday)) {
          samplesByWeekday.set(weekday, { year, month });
        }
      }
    }

    expect(samplesByWeekday.size).toBe(7);

    const expectedDayByWeekday: Record<number, { offset: number; day: number }> = {
      0: { offset: 0, day: 17 }, // Sunday -> 17th
      1: { offset: 6, day: 23 }, // Monday -> 23rd
      2: { offset: 5, day: 22 }, // Tuesday -> 22nd
      3: { offset: 4, day: 21 }, // Wednesday -> 21st
      4: { offset: 3, day: 20 }, // Thursday -> 20th
      5: { offset: 2, day: 19 }, // Friday -> 19th
      6: { offset: 1, day: 18 }, // Saturday -> 18th
    };

    for (let weekday = 0; weekday <= 6; weekday += 1) {
      const sample = samplesByWeekday.get(weekday)!;
      const result = calculateZikrTeraDate(sample.year, sample.month);

      expect(result.referenceDay).toBe(17);
      expect(result.referenceWeekday).toBe(weekday);
      expect(result.offsetDays).toBe(expectedDayByWeekday[weekday]!.offset);
      expect(result.scheduledEthiopianDate.day).toBe(
        expectedDayByWeekday[weekday]!.day,
      );
      expect(result.scheduledEthiopianDate.month).toBe(sample.month);
      expect(result.scheduledEthiopianDate.year).toBe(sample.year);

      // Verify exact Gregorian date is a Sunday (0)
      const gDate = new Date(
        Date.UTC(
          result.scheduledGregorianDate.year,
          result.scheduledGregorianDate.month - 1,
          result.scheduledGregorianDate.day,
        ),
      );
      expect(gDate.getUTCDay()).toBe(0);
    }
  });

  it('handles Ethiopian leap years and Pagume boundaries accurately', () => {
    // Ethiopian leap years satisfy year % 4 === 3 (e.g., 2015, 2019, 2023)
    expect(isEthiopianLeapYear(2015)).toBe(true);
    expect(isEthiopianLeapYear(2018)).toBe(false);
    expect(isEthiopianLeapYear(2019)).toBe(true);

    expect(getEthiopianMonthDays(2018, 13)).toBe(5);
    expect(getEthiopianMonthDays(2019, 13)).toBe(6);
    for (let m = 1; m <= 12; m += 1) {
      expect(getEthiopianMonthDays(2019, m)).toBe(30);
    }

    // After Ethiopian leap year 2015 (Pagume 6 = 2023-09-11), Meskerem 1, 2016 is 2023-09-12
    expect(ethiopianToGregorian({ year: 2015, month: 13, day: 6 })).toEqual({
      year: 2023,
      month: 9,
      day: 11,
    });
    expect(ethiopianToGregorian({ year: 2016, month: 1, day: 1 })).toEqual({
      year: 2023,
      month: 9,
      day: 12,
    });

    // Normal year 2018: Pagume 5 -> Meskerem 1, 2019
    const pagume5 = ethiopianToGregorian({ year: 2018, month: 13, day: 5 });
    const meskerem1 = ethiopianToGregorian({ year: 2019, month: 1, day: 1 });
    const diffDays =
      (Date.UTC(meskerem1.year, meskerem1.month - 1, meskerem1.day) -
        Date.UTC(pagume5.year, pagume5.month - 1, pagume5.day)) /
      86_400_000;
    expect(diffDays).toBe(1);

    // Round-trip Gregorian <-> Ethiopian
    const roundTrip = gregorianToEthiopian(pagume5);
    expect(roundTrip).toEqual({ year: 2018, month: 13, day: 5 });

    // Day 6 of Pagume in a non-leap year must throw
    expect(() =>
      ethiopianToGregorian({ year: 2018, month: 13, day: 6 }),
    ).toThrow(RangeError);
  });

  it('generates 12 strictly chronological Sunday schedules per Ethiopian year and rejects Pagume', () => {
    const schedules = generateYearlyZikrTeraSchedule(2019);
    expect(schedules).toHaveLength(12);
    expect(ETHIOPIAN_MONTHS).toHaveLength(13);

    for (let i = 0; i < schedules.length; i += 1) {
      const item = schedules[i]!;
      expect(item.ethiopianMonth).toBe(i + 1);
      expect(item.scheduledEthiopianDate.day).toBeGreaterThanOrEqual(17);
      expect(item.scheduledEthiopianDate.day).toBeLessThanOrEqual(23);
      if (i > 0) {
        expect(item.gregorianIsoDate > schedules[i - 1]!.gregorianIsoDate).toBe(
          true,
        );
      }
    }

    expect(() => calculateZikrTeraDate(2019, 13)).toThrow(RangeError);
    expect(() => calculateZikrTeraDate(2019, 0)).toThrow(RangeError);
    expect(
      formatEthiopianDate({ year: 2019, month: 1, day: 17 }, 'amharic'),
    ).toBe('መስከረም 17, 2019');
  });

  it('enforces the exact 3-distinct-deacon assignment Zod validation rule', () => {
    const id1 = '11111111-1111-4111-8111-111111111111';
    const id2 = '22222222-2222-4222-8222-222222222222';
    const id3 = '33333333-3333-4333-8333-333333333333';

    expect(
      ZikrTeraAssignmentSchema.safeParse({ deaconIds: [id1, id2, id3] }).success,
    ).toBe(true);
    expect(
      ZikrTeraAssignmentSchema.safeParse({ deaconIds: [id1, id2] }).success,
    ).toBe(false);
    expect(
      ZikrTeraAssignmentSchema.safeParse({
        deaconIds: [id1, id2, id3, '44444444-4444-4444-8444-444444444444'],
      }).success,
    ).toBe(false);
    expect(
      ZikrTeraAssignmentSchema.safeParse({ deaconIds: [id1, id1, id2] }).success,
    ).toBe(false);
  });

  it('verifies Tahsas 2019 E.C. and all 12 months of 2018, 2019, and 2020 E.C. land on the exact first Sunday >= 17th', () => {
    // Verify 2019 E.C. Meskerem 1 and Tahsas 1..20 exact calendar alignment
    expect(ethiopianToGregorian({ year: 2019, month: 1, day: 1 })).toEqual({
      year: 2026,
      month: 9,
      day: 11,
    });
    expect(ethiopianToGregorian({ year: 2019, month: 4, day: 1 })).toEqual({
      year: 2026,
      month: 12,
      day: 10,
    });
    expect(ethiopianToGregorian({ year: 2019, month: 4, day: 17 })).toEqual({
      year: 2026,
      month: 12,
      day: 26,
    });
    expect(ethiopianToGregorian({ year: 2019, month: 4, day: 18 })).toEqual({
      year: 2026,
      month: 12,
      day: 27,
    });
    expect(ethiopianToGregorian({ year: 2019, month: 4, day: 20 })).toEqual({
      year: 2026,
      month: 12,
      day: 29,
    });

    // Tahsas 17, 2019 is Saturday (2026-12-26) -> Zikr Tera is Sunday Tahsas 18, 2019 (2026-12-27)
    const tahsas2019 = calculateZikrTeraDate(2019, 4);
    expect(tahsas2019.referenceWeekday).toBe(6);
    expect(tahsas2019.offsetDays).toBe(1);
    expect(tahsas2019.scheduledEthiopianDate).toEqual({
      year: 2019,
      month: 4,
      day: 18,
    });
    expect(tahsas2019.gregorianIsoDate).toBe('2026-12-27');

    // Verify all 12 months of 2018, 2019 (leap year), and 2020 E.C.
    for (const year of [2018, 2019, 2020]) {
      const yearly = generateYearlyZikrTeraSchedule(year);
      expect(yearly).toHaveLength(12);

      for (const item of yearly) {
        const gDate = new Date(
          Date.UTC(
            item.scheduledGregorianDate.year,
            item.scheduledGregorianDate.month - 1,
            item.scheduledGregorianDate.day,
          ),
        );
        expect(gDate.getUTCDay()).toBe(0);

        // Ensure no earlier day in [17, scheduledDay - 1] was a Sunday
        for (let d = 17; d < item.scheduledEthiopianDate.day; d += 1) {
          const earlierGc = ethiopianToGregorian({
            year,
            month: item.ethiopianMonth,
            day: d,
          });
          const earlierUtcDay = new Date(
            Date.UTC(earlierGc.year, earlierGc.month - 1, earlierGc.day),
          ).getUTCDay();
          expect(earlierUtcDay).not.toBe(0);
        }
      }
    }
  });
});
