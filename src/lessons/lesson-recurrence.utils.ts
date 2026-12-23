export interface LocalLessonTime {
  year: number;
  month: number;
  day: number;
  hour: number;
  minute: number;
}

export function getLocalLessonTime(
  instant: Date,
  timeZone: string,
): LocalLessonTime {
  if (!Number.isFinite(instant.getTime())) {
    throw new RangeError('Invalid date');
  }

  const formatter = new Intl.DateTimeFormat('en-GB', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  });

  const values = Object.fromEntries(
    formatter.formatToParts(instant)
      .filter(part => part.type !== 'literal')
      .map(part => [part.type, Number(part.value)]),
  );

  return {
    year: values.year,
    month: values.month,
    day: values.day,
    hour: values.hour,
    minute: values.minute,
  };
}

export function addLocalCalendarDays(
  local: LocalLessonTime,
  days: number,
): LocalLessonTime {
  if (!Number.isInteger(days)) {
    throw new RangeError('Invalid day offset');
  }

  const date = new Date(Date.UTC(
    local.year,
    local.month - 1,
    local.day + days,
    local.hour,
    local.minute,
  ));

  return {
    year: date.getUTCFullYear(),
    month: date.getUTCMonth() + 1,
    day: date.getUTCDate(),
    hour: local.hour,
    minute: local.minute,
  };
}

export function localLessonTimeToUtc(
  local: LocalLessonTime,
  timeZone: string,
): Date {
  const base = Date.UTC(
    local.year, local.month - 1, local.day,
    local.hour, local.minute,
  );

  const matches: Date[] = [];

  for (let offset = -14 * 60; offset <= 14 * 60; offset += 15) {
    const candidate = new Date(base - offset * 60_000);
    const value = getLocalLessonTime(candidate, timeZone);

    if (
      value.year === local.year &&
      value.month === local.month &&
      value.day === local.day &&
      value.hour === local.hour &&
      value.minute === local.minute
    ) {
      matches.push(candidate);
    }
  }

  if (matches.length !== 1) {
    throw new RangeError(
      'Ambiguous or nonexistent local lesson time',
    );
  }

  return matches[0];
}

export function generateWeeklyLessonDates(
  start: Date,
  timeZone: string,
  count: number,
): Date[] {
  if (!Number.isInteger(count) || count < 1 || count > 104) {
    throw new RangeError('Invalid recurrence count');
  }

  const localStart = getLocalLessonTime(start, timeZone);
  const dates: Date[] = [];

  for (let index = 0; index < count; index++) {
    const local = addLocalCalendarDays(localStart, index * 7);
    dates.push(localLessonTimeToUtc(local, timeZone));
  }

  return dates;
}
