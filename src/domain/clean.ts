import type { LogValue } from './types.ts'

/** Drops empty fields; an empty object clears the log. */
export const clean = (value: LogValue): LogValue | null => {
  const entries = Object.entries(value).filter(([, v]) =>
    v !== undefined && v !== false &&
    !(typeof v === 'object' && Object.values(v).every((x) => x === undefined)))
  return entries.length ? (Object.fromEntries(entries) as LogValue) : null
}
