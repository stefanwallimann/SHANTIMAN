import { ConsoleLogger } from '@nestjs/common';
import { AdvancedConsoleLogger, QueryFailedError } from 'typeorm';
import type { QueryRunner } from 'typeorm';

/**
 * Logs only errors and warnings of the database, without the values.
 * With `logQueries` it logs every query including values such as email
 * addresses and password hashes; use that only for debugging.
 */
export class DatabaseLogger extends AdvancedConsoleLogger {
  constructor(private readonly logQueries = false) {
    super(logQueries ? true : ['error', 'warn']);
  }

  override logQueryError(
    error: string,
    query: string,
    parameters?: any[],
    queryRunner?: QueryRunner,
  ): void {
    super.logQueryError(
      error, query, this.logQueries ? parameters : undefined, queryRunner,
    );
  }

  override logQuerySlow(
    time: number,
    query: string,
    parameters?: any[],
    queryRunner?: QueryRunner,
  ): void {
    super.logQuerySlow(
      time, query, this.logQueries ? parameters : undefined, queryRunner,
    );
  }
}

/**
 * A `QueryFailedError` carries the query values (`parameters`, `detail`), and
 * the console prints them. This keeps only what is needed to find the error.
 */
export function loggableError(error: unknown): unknown {
  if (!(error instanceof QueryFailedError)) return error;
  const { code, table, constraint } = error as QueryFailedError & {
    code?: string;
    table?: string;
    constraint?: string;
  };
  const facts = Object.entries({ code, table, constraint })
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}=${value}`)
    .join(' ');
  return `${error.stack ?? error.message}${facts && `\n    ${facts}`}`;
}

/** Nest logger that removes query values from database errors. */
export class SafeConsoleLogger extends ConsoleLogger {
  override error(message: any, ...optionalParams: any[]): void {
    super.error(loggableError(message), ...optionalParams);
  }
}
