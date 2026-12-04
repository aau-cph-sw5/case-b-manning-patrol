import { useEffect, useState } from 'react'
import { BarChart } from '@mui/x-charts/BarChart'
import { getCoverageSummary, type DurationBucket } from '@/api/coverageSummaryApi'
import './BarCharts.css'

/**
 * One zero-filled bucket for hour 0, so the chart has an axis to render
 * when the shift has no registered events yet.
 */
const EMPTY_BUCKETS: DurationBucket[] = [
  { label: '0:00-0:59', overdue_count: 0, at_risk_count: 0 },
]

/**
 * Histogram of when stations went overdue or at-risk during one shift, per
 * one-hour bucket, fetched from GET /api/v2/coverage/summary whenever the
 * selected shift date changes. The axis ends at the last bucket with a
 * registered event. Shows an error message when the request fails.
 */
export default function BarCharts({ shiftDate }: { shiftDate: string }) {
  const [buckets, setBuckets] = useState<DurationBucket[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    // Noon UTC stays within the selected date in Europe/Copenhagen
    // (UTC+1/+2), so the backend resolves the shift starting that day
    // regardless of daylight saving.
    getCoverageSummary(`${shiftDate}T12:00:00Z`)
      .then((summary) =>
        setBuckets(summary.buckets.length > 0 ? summary.buckets : EMPTY_BUCKETS),
      )
      .catch((err) => setError(err.message))
  }, [shiftDate])

  return (
    <div className="bar-charts">
      <section className="card bar-chart-card">
        <h2>Overskredet station bemandelse</h2>
        {error && <p className="bar-charts-error">Kunne ikke hente data: {error}</p>}
        <BarChart
          series={[
            {
              type: 'bar',
              data: buckets.map((b) => b.overdue_count),
              label: 'Overskredet',
              color: '#d32f2f',
            },
            {
              type: 'bar',
              data: buckets.map((b) => b.at_risk_count),
              label: 'I risiko',
              color: '#fbc02d',
            },
          ]}
          xAxis={[{ scaleType: 'band', data: buckets.map((b) => b.label) }]}
        />
      </section>
    </div>
  )
}
