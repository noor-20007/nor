import { weekday } from './dates.ts'
import type { DateStr, StudyBlock, StudyLog } from './types.ts'

export const blocksOn = (blocks: StudyBlock[], date: DateStr) =>
  blocks.filter((b) => b.startDate <= date && date <= b.endDate)

export const blockDailyHours = (block: StudyBlock, date: DateStr) =>
  block.studyDays.includes(weekday(date)) ? block.weeklyHours / block.studyDays.length : 0

export const studyTarget = (blocks: StudyBlock[], date: DateStr) =>
  blocksOn(blocks, date).reduce((a, b) => a + blockDailyHours(b, date), 0)

export function studyHours(logs: StudyLog[], date: DateStr): number | undefined {
  const own = logs.filter((l) => l.date === date)
  return own.length ? own.reduce((a, l) => a + l.minutes, 0) / 60 : undefined
}
