import { useEffect, useState } from 'react'
import {getShiftSummary, type ShiftSummary} from '@/api/shiftSummaryApi'

export function useShiftSummary(day: string) {
  const [summary, setSummary] = useState<ShiftSummary | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    let cancelled = false

    setSummary(null)
    setError(null)
    setLoading(true)

    getShiftSummary(day)
      .then((data) => {
        if (!cancelled) setSummary(data)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setError(
            err instanceof Error ? err.message : 'Could not fetch shift summary',
          )
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false)
      })

    return () => {
      cancelled = true
    }
  }, [day])

  return { summary, error, loading }
}