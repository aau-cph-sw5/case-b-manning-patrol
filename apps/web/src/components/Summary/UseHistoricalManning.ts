import { useEffect, useState } from 'react'
import { getReportData } from '@/api/reportDataApi'

type ManningFigures = {
  manning_percent: number | null
  m1m2_manning_percent: number | null
  m3m4_manning_percent: number | null
}

export function useHistoricalManning(date: string) {
  const [figures, setFigures] = useState<ManningFigures | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const controller = new AbortController()
    let cancelled = false

    setFigures(null)
    setError(null)

    getReportData(date, controller.signal)
      .then((report) => {
        if (!cancelled) {
          setFigures({
            manning_percent: report.manning_percent,
            m1m2_manning_percent: report.m1m2_manning_percent,
            m3m4_manning_percent: report.m3m4_manning_percent,
          })
        }
      })
      .catch((err: unknown) => {
        if (!cancelled && !controller.signal.aborted) {
          setError(err instanceof Error ? err.message : 'Kunne ikke hente bemanding')
        }
      })

    return () => {
      cancelled = true
      controller.abort()
    }
  }, [date])

  return { figures, error }
}