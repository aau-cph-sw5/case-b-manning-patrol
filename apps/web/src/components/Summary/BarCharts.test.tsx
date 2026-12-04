// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type { DurationBucket } from '@/api/shiftSummaryApi'

import BarCharts from './BarCharts'

vi.mock('@mui/x-charts/BarChart', () => ({
  BarChart: ({
    series,
    xAxis,
  }: {
    series: unknown[]
    xAxis: unknown[]
  }) => (
    <div
      data-testid="bar-chart"
      data-series={JSON.stringify(series)}
      data-x-axis={JSON.stringify(xAxis)}
    />
  ),
}))

afterEach(() => {
  cleanup()
})

describe('BarCharts', () => {
  it('renders the buckets received from the shift summary', () => {
    const buckets: DurationBucket[] = [
      { label: '0:00-0:59', overdue_count: 2, at_risk_count: 1 },
      { label: '1:00-1:59', overdue_count: 0, at_risk_count: 3 },
    ]

    render(<BarCharts buckets={buckets} />)

    const chart = screen.getByTestId('bar-chart')
    expect(chart.getAttribute('data-series')).toContain('"data":[2,0]')
    expect(chart.getAttribute('data-series')).toContain('"data":[1,3]')
    expect(chart.getAttribute('data-x-axis')).toContain('0:00-0:59')
    expect(chart.getAttribute('data-x-axis')).toContain('1:00-1:59')
  })

  it('renders an empty first-hour bucket when no summary buckets are available', () => {
    render(<BarCharts />)

    const chart = screen.getByTestId('bar-chart')
    expect(chart.getAttribute('data-series')).toContain('"data":[0]')
    expect(chart.getAttribute('data-x-axis')).toContain('0:00-0:59')
  })
})
