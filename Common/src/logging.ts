export type AppLogLevel = 'info' | 'warning' | 'error';

export function submitLogSafely(
  submit: () => PromiseLike<unknown>
): void {
  try {
    void Promise.resolve(submit()).catch(() => undefined);
  } catch {
    // Logging must never interfere with the app operation.
  }
}