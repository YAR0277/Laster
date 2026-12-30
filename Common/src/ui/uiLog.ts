// Logging for the shared screens (photos, chat). Each app plugs in its own
// app log at startup with setUiLog(); until then nothing is written. Never
// log message text or other personal details: lengths, sizes, times and
// trip IDs only.
type Level = 'log' | 'warn' | 'error';
type Sink = (level: Level, ...args: unknown[]) => void;

let sink: Sink | null = null;

export function setUiLog(fn: Sink) {
  sink = fn;
}

function write(level: Level, args: unknown[]) {
  try {
    sink?.(level, ...args);
  } catch {
    // Logging must never interfere with the app.
  }
}

export const uiLog = {
  log: (...args: unknown[]) => write('log', args),
  warn: (...args: unknown[]) => write('warn', args),
  error: (...args: unknown[]) => write('error', args),
};

/** A file's size in KB for the logs, or '?' if it cannot be read. */
export function kb(bytes: number | null | undefined) {
  return typeof bytes === 'number' && bytes >= 0 ? `${Math.round(bytes / 1024)} KB` : '? KB';
}

/** Error text for the logs. */
export function errText(e: unknown) {
  return e instanceof Error ? e.message : String(e);
}
