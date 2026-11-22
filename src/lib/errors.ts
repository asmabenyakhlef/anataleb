export type AppErrorCode =
  'NOT_FOUND' | 'VALIDATION' | 'FORBIDDEN' | 'UNAUTHORIZED' | 'NETWORK' | 'TIMEOUT' | 'UNKNOWN';

/** The one error type the data layer and the AI client throw. Screens map `code` to a localized message. */
export class AppError extends Error {
  constructor(
    readonly code: AppErrorCode,
    message: string,
    readonly details?: unknown,
  ) {
    super(message);
    this.name = 'AppError';
  }

  get retryable(): boolean {
    return this.code === 'NETWORK' || this.code === 'TIMEOUT';
  }
}
