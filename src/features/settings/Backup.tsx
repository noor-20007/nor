import { useQueryClient } from '@tanstack/react-query'
import { useState } from 'react'
import { Card } from '../../components/ui.tsx'
import { exportFile, parseBackup } from '../../data/backup.ts'
import { useRepo } from '../../data/hooks.ts'
import { tableNames, type Data } from '../../data/repo.ts'
import { lastExport, markExported } from '../../data/reminder.ts'
import { t } from '../../i18n/ar.ts'

export function Backup({ data }: { data: Data }) {
  const repo = useRepo()
  const cache = useQueryClient()
  const [message, setMessage] = useState('')

  const download = () => {
    const link = document.createElement('a')
    link.href = URL.createObjectURL(new Blob([exportFile(data)], { type: 'application/json' }))
    link.download = `life-system-${new Date().toISOString().slice(0, 10)}.json`
    link.click()
    URL.revokeObjectURL(link.href)
    markExported()
    setMessage(t.backup.exported)
  }

  const restore = async (input: HTMLInputElement) => {
    const file = input.files?.[0]
    if (!file) return
    try {
      const backup = parseBackup(await file.text(), data)
      const summary = tableNames
        .filter((n) => backup[n])
        .map((n) => `${t.backup.tables[n]}: ${data[n].length} ← ${backup[n]!.length}`)
        .join('\n')
      if (confirm(`${t.backup.confirm}\n\n${summary}`)) {
        await repo.restore(backup)
        await cache.invalidateQueries({ queryKey: ['data'] })
        setMessage(t.backup.imported)
      }
    } catch {
      setMessage(t.backup.failed)
    }
    input.value = ''
  }

  const last = lastExport()
  return (
    <Card title={t.backup.title} note={last && t.backup.last(last)}>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="button" onClick={download}>{t.backup.export}</button>
        <label className="button inline-flex cursor-pointer items-center">
          {t.backup.import}
          <input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => restore(e.target)} />
        </label>
      </div>
      <p className="mt-2 text-sm text-muted">{t.backup.images}</p>
      {message && <p role="status" className="mt-2 text-sm">{message}</p>}
    </Card>
  )
}
