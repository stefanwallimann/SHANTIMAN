import { describe, it, expect } from 'vitest';
import { getLocalLessonTime, localLessonTimeToUtc, generateWeeklyLessonDates } from './lesson-recurrence.utils.js';

describe('Lesson recurrence timezone', () => {
  const zone = 'Europe/Zurich';

  it('uses winter local time', () => {
    const result = getLocalLessonTime(
      new Date('2027-01-11T17:00:00Z'), zone,
    );
    expect(result.hour).toBe(18);
  });

  it('uses summer local time', () => {
    const result = getLocalLessonTime(
      new Date('2027-07-12T16:00:00Z'), zone,
    );
    expect(result.hour).toBe(18);
  });

  it('keeps local time across DST change', () => {
    const winter = getLocalLessonTime(
      new Date('2027-03-22T17:00:00Z'), zone,
    );
    const summer = getLocalLessonTime(
      new Date('2027-03-29T16:00:00Z'), zone,
    );

    expect(winter.hour).toBe(18);
    expect(summer.hour).toBe(18);
  });

  it('rejects invalid dates', () => {
    expect(() =>
      getLocalLessonTime(new Date('invalid'), zone),
    ).toThrow('Invalid date');
  });

  it("converts winter local time to UTC", () => {
    const result = localLessonTimeToUtc(
      { year: 2027, month: 1, day: 11, hour: 18, minute: 0 },
      zone,
    );
    expect(result.toISOString()).toBe("2027-01-11T17:00:00.000Z");
  });

  it("converts summer local time to UTC", () => {
    const result = localLessonTimeToUtc(
      { year: 2027, month: 7, day: 12, hour: 18, minute: 0 },
      zone,
    );
    expect(result.toISOString()).toBe("2027-07-12T16:00:00.000Z");
  });

  it("rejects nonexistent local time", () => {
    expect(() =>
      localLessonTimeToUtc(
        { year: 2027, month: 3, day: 28, hour: 2, minute: 30 },
        zone,
      ),
    ).toThrow("Ambiguous or nonexistent");
  });

  it("rejects ambiguous local time", () => {
    expect(() =>
      localLessonTimeToUtc(
        { year: 2027, month: 10, day: 31, hour: 2, minute: 30 },
        zone,
      ),
    ).toThrow("Ambiguous or nonexistent");
  });

  it("generates weekly lessons across DST", () => {
    const dates = generateWeeklyLessonDates(
      new Date("2027-03-22T17:00:00Z"), zone, 3,
    );

    expect(dates.map(d => d.toISOString())).toEqual([
      "2027-03-22T17:00:00.000Z",
      "2027-03-29T16:00:00.000Z",
      "2027-04-05T16:00:00.000Z",
    ]);
  });

  it("preserves local lesson hour", () => {
    const dates = generateWeeklyLessonDates(
      new Date("2027-03-22T17:00:00Z"), zone, 3,
    );

    expect(dates.map(d => getLocalLessonTime(d, zone).hour))
      .toEqual([18, 18, 18]);
  });

  it("rejects invalid recurrence counts", () => {
    expect(() =>
      generateWeeklyLessonDates(new Date(), zone, 0),
    ).toThrow("Invalid recurrence count");

    expect(() =>
      generateWeeklyLessonDates(new Date(), zone, 105),
    ).toThrow("Invalid recurrence count");
  });
});
