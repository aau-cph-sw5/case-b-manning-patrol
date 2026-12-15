// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'

import { afterEach, describe, expect, it } from 'vitest'

import type { OverdueStationEvent } from '@/api/shiftSummaryApi'

import OverdueList from './OverdueList'

afterEach(cleanup)

const EVENTS: OverdueStationEvent[] = [
  { station_id: 'STN-001', station_name: 'Vestamager', area_id: 'PA-001-P', area_kind: 'platform', overdue_at: '2026-12-02T00:00:00+01:00' },
  { station_id: 'STN-015', station_name: 'Flintholm', area_id: 'PA-015-C', area_kind: 'concourse', overdue_at: '2026-12-02T00:23:00+01:00' },
]

describe('OverdueList', () => {
  it('shows the heading', () => {
    render(<OverdueList events={EVENTS} />)

    expect(screen.getByRole('heading', { name: 'Overskredne stationer' })).toBeTruthy()
  })

  it('renders each overdue station as "name kl. HH:MM" in local time', () => {
    render(<OverdueList events={EVENTS} />)

    expect(screen.getByText('Vestamager perron kl. 00:00')).toBeTruthy()
    expect(screen.getByText('Flintholm forhal kl. 00:23')).toBeTruthy()
  })

  it('renders one row per episode when a station went overdue twice', () => {
    const repeated: OverdueStationEvent[] = [
      { station_id: 'STN-015', station_name: 'Flintholm', area_id: 'PA-015-P', area_kind: 'platform', overdue_at: '2026-12-02T00:00:00+01:00' },
      { station_id: 'STN-015', station_name: 'Flintholm', area_id: 'PA-015-P', area_kind: 'platform', overdue_at: '2026-12-02T02:30:00+01:00' },
    ]

    render(<OverdueList events={repeated} />)

    expect(screen.getByText('Flintholm perron kl. 00:00')).toBeTruthy()
    expect(screen.getByText('Flintholm perron kl. 02:30')).toBeTruthy()
    expect(screen.getAllByRole('listitem')).toHaveLength(2)
  })

  it('shows an empty-state message when no stations were overdue', () => {
    render(<OverdueList events={[]} />)

    expect(screen.getByText('Ingen overskredne stationer i denne vagt.')).toBeTruthy()
    expect(screen.queryByRole('listitem')).toBeNull()
  })
})
