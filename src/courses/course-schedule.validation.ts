import { BadRequestException } from '@nestjs/common';

export interface ScheduleEntryInput {
  executionDate: string;
  startTime: string;
  durationMinutes: number;
  tenantId?: string;
  courseId?: string;
}

export interface ScheduleBounds {
  tenantId: string;
  courseId: string;
  courseType: string;
  startDate: string | null;
  endDate: string | null;
}

function isCalendarDate(value: unknown): value is string {
  if (typeof value !== 'string') return false;
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (year < 1 || month < 1 || month > 12 || day < 1) return false;
  const leap = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const lengths = [31, leap ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  return day <= lengths[month - 1];
}

function isMinuteTime(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

/**
 * Pure pre-persistence validation. No database access or mutation.
 * Entries are a complete proposed set, not a partial patch.
 * Call within the same transaction as the eventual database write.
 */
export function validateRecurringSchedule(
  bounds: ScheduleBounds,
  entries: readonly ScheduleEntryInput[],
  requireEntries = false,
): void {
  if (bounds.courseType !== 'RECURRING') {
    throw new BadRequestException('Schedule entries require RECURRING course type');
  }
  if (!Array.isArray(entries)) {
    throw new BadRequestException('Schedule entries must be an array');
  }
  if (requireEntries && entries.length === 0) {
    throw new BadRequestException('At least one schedule entry required');
  }
  // Empty drafts are allowed, but every submitted entry needs valid course bounds.
  if (entries.length === 0 && !requireEntries) return;
  if (!isCalendarDate(bounds.startDate) || !isCalendarDate(bounds.endDate) ||
      bounds.endDate < bounds.startDate) {
    throw new BadRequestException('Valid course date boundaries required');
  }
  const slots = new Set<string>();
  for (const entry of entries) {
    if (!entry || typeof entry !== 'object') {
      throw new BadRequestException('Invalid schedule entry');
    }
    if (!isCalendarDate(entry.executionDate) ||
        entry.executionDate < bounds.startDate || entry.executionDate > bounds.endDate) {
      throw new BadRequestException('Schedule date outside course period or invalid');
    }
    if (!isMinuteTime(entry.startTime)) {
      throw new BadRequestException('Invalid schedule start time');
    }
    if (!Number.isInteger(entry.durationMinutes) || entry.durationMinutes <= 0) {
      throw new BadRequestException('Schedule duration must be a positive integer');
    }
    if (entry.tenantId !== undefined && entry.tenantId !== bounds.tenantId) {
      throw new BadRequestException('Schedule tenant mismatch');
    }
    if (entry.courseId !== undefined && entry.courseId !== bounds.courseId) {
      throw new BadRequestException('Schedule course mismatch');
    }
    const slot = `${entry.executionDate}|${entry.startTime}`;
    if (slots.has(slot)) {
      throw new BadRequestException('Duplicate schedule date and time');
    }
    slots.add(slot);
  }
}
