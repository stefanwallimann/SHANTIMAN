import { inspect } from 'node:util';
import { Logger } from '@nestjs/common';
import { QueryFailedError } from 'typeorm';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { DatabaseLogger, loggableError, SafeConsoleLogger } from './safe-logging.js';

const secret = 'anna@example.invalid';
let output = '';

const failure = () => new QueryFailedError(
  'INSERT INTO users VALUES ($1)',
  [secret],
  Object.assign(new Error('duplicate key value'), {
    code: '23505', table: 'users', constraint: 'uq_email',
    detail: `Key (email)=(${secret}) already exists.`,
  }),
);

beforeEach(() => {
  output = '';
  const capture = (...args: unknown[]) => {
    output += args.map(arg => typeof arg === 'string' ? arg : inspect(arg)).join(' ');
    return true;
  };
  for (const method of ['log', 'info', 'warn', 'error'] as const) {
    vi.spyOn(console, method).mockImplementation(capture);
  }
  vi.spyOn(process.stdout, 'write').mockImplementation(capture as never);
  vi.spyOn(process.stderr, 'write').mockImplementation(capture as never);
});

afterEach(() => {
  Logger.overrideLogger(true);
  vi.restoreAllMocks();
});

describe('DatabaseLogger', () => {
  it('does not log queries by default', () => {
    new DatabaseLogger().logQuery('SELECT 1', [secret]);
    expect(output).toBe('');
  });

  it('logs failed and slow queries without values', () => {
    const logger = new DatabaseLogger();
    logger.logQueryError('duplicate key value', 'INSERT 1', [secret]);
    expect(output).toContain('duplicate key value');
    logger.logQuerySlow(99, 'SELECT 1', [secret]);
    expect(output).toContain('99');
    expect(output).not.toContain(secret);
  });

  it('logs queries with values when switched on', () => {
    new DatabaseLogger(true).logQuery('SELECT 1', [secret]);
    expect(output).toContain(secret);
  });
});

describe('SafeConsoleLogger', () => {
  it('logs an unhandled database error without values', () => {
    Logger.overrideLogger(new SafeConsoleLogger());
    new Logger('ExceptionsHandler').error(failure());
    expect(output).toContain('duplicate key value');
    expect(output).toContain('code=23505 table=users constraint=uq_email');
    expect(output).toContain('safe-logging.spec.ts');
    expect(output).not.toContain(secret);
  });

  it('leaves other errors unchanged', () => {
    const error = new Error('other');
    expect(loggableError(error)).toBe(error);
  });
});
