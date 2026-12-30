// Remembered per device, not in the database.
const KEY = 'life-system-last-export'
export const lastExport = () => localStorage.getItem(KEY)
export const markExported = () => localStorage.setItem(KEY, new Date().toISOString().slice(0, 10))

/** True when there is something to lose and no export from this device in 30 days. */
export function exportOverdue(firstLog: string | undefined, today: string) {
  const since = lastExport() ?? firstLog
  return !!since && Date.parse(today) - Date.parse(since) > 30 * 86_400_000
}
