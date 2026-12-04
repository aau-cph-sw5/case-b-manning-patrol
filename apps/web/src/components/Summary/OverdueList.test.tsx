// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'

import { afterEach, describe, expect, it } from 'vitest'

import type { OverdueStationEvent } from '@/api/shiftSummaryApi'

import OverdueList from './OverdueList'

afterEach(cleanup)

const EVENTS: OverdueStationEvent[] = [
  { station_id: 'STN-001', station_name: 'Vestamager', overdue_at: '2026-12-02T00:00:00+01:00' },
  { station_id: 'STN-015', station_name: 'Flintholm', overdue_at: '2026-12-02T00:23:00+01:00' },
]

describe('OverdueList', () => {
  it('shows the heading', () => {
    render(<OverdueList events={EVENTS} />)

    expect(screen.getByRole('heading', { name: 'Overskredne stationer' })).toBeTruthy()
  })

  it('renders each overdue station as "name kl. HH:MM" in local time', () => {
    render(<OverdueList events={EVENTS} />)

    expect(screen.getByText('Vestamager kl. 00:00')).toBeTruthy()
    expect(screen.getByText('Flintholm kl. 00:23')).toBeTruthy()
  })

  it('shows an empty-state message when no stations were overdue', () => {
    render(<OverdueList events={[]} />)

    expect(screen.getByText('Ingen overskredne stationer i denne vagt.')).toBeTruthy()
    expect(screen.queryByRole('listitem')).toBeNull()
  })
})
