export type AppLogLevel = 'info' | 'warning' | 'error';

type AppLogSubmit = (
  level: AppLogLevel,
  message: string
) => PromiseLike<unknown>;

function formatLogArgument(value: unknown): string {
  if (value instanceof Error) {
    return `${value.name}: ${value.message}`;
  }

  if (typeof value === 'string') {
    return value;
  }

  if (value === null) {
    return 'null';
  }

  if (typeof value === 'object') {
    try {
      return JSON.stringify(value) ?? String(value);
    } catch {
      return String(value);
    }
  }

  return String(value);
}

export function submitLogSafely(
  submit: () => PromiseLike<unknown>
): void {
  try {
    void Promise.resolve(submit()).catch(() => undefined);
  } catch {
    // Logging must never interfere with the app operation.
  }
}

export function createAppLogger(submit: AppLogSubmit) {
  function write(
    level: AppLogLevel,
    consoleMethod: 'log' | 'warn' | 'error',
    args: unknown[]
  ): void {
    if (__DEV__) {
      console[consoleMethod](...args);
    }

    const message = args.map(formatLogArgument).join(' ');

    if (!message.trim()) {
      return;
    }

    submitLogSafely(() => submit(level, message));
  }

  return {
    log: (...args: unknown[]) => write('info', 'log', args),
    warn: (...args: unknown[]) => write('warning', 'warn', args),
    error: (...args: unknown[]) => write('error', 'error', args),
  };
}
