import { BarChart } from '@mui/x-charts/BarChart'
import type { DurationBucket } from '@/api/shiftSummaryApi'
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
 * one-hour bucket. The buckets are supplied by the shift summary request.
 */
export default function BarCharts({
  buckets = [],
}: {
  buckets?: DurationBucket[]
}) {
  const chartBuckets = buckets.length > 0 ? buckets : EMPTY_BUCKETS
  return (
    <div className="bar-charts">
      <section className="card bar-chart-card">
        <h2>Overskredet station bemandelse</h2>
        <BarChart
          series={[
            {
              type: 'bar',
              data: chartBuckets.map((b) => b.overdue_count),
              label: 'Overskredet',
              color: '#d32f2f',
            },
            {
              type: 'bar',
              data: chartBuckets.map((b) => b.at_risk_count),
              label: 'I risiko',
              color: '#fbc02d',
            },
          ]}
          xAxis={[{ scaleType: 'band', data: chartBuckets.map((b) => b.label) }]}
        />
      </section>
    </div>
  )
}
