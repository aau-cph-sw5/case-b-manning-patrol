// @vitest-environment jsdom
import { cleanup, render, waitFor } from '@testing-library/react'

import { afterEach, describe, expect, it, vi } from 'vitest'

import { getCoverageSummary } from '@/api/coverageSummaryApi'

import BarCharts from './BarCharts'

vi.mock('@/api/coverageSummaryApi', () => ({ getCoverageSummary: vi.fn() }))

vi.mock('@mui/x-charts/BarChart', () => ({ BarChart: () => null }))

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe('BarCharts', () => {
  it('fetches the summary of the shift starting on the selected date', async () => {
    vi.mocked(getCoverageSummary).mockResolvedValue({
      shift_start: '2026-11-27T00:00:00Z',
      buckets: [],
    })

    render(<BarCharts shiftDate="2026-11-27" />)

    await waitFor(() =>
      expect(getCoverageSummary).toHaveBeenCalledWith('2026-11-27T12:00:00Z'),
    )
  })

  it('refetches when the selected date changes', async () => {
    vi.mocked(getCoverageSummary).mockResolvedValue({
      shift_start: '2026-11-27T00:00:00Z',
      buckets: [],
    })

    const { rerender } = render(<BarCharts shiftDate="2026-11-27" />)
    await waitFor(() => expect(getCoverageSummary).toHaveBeenCalledTimes(1))

    rerender(<BarCharts shiftDate="2026-11-26" />)

    await waitFor(() =>
      expect(getCoverageSummary).toHaveBeenCalledWith('2026-11-26T12:00:00Z'),
    )
  })
})
