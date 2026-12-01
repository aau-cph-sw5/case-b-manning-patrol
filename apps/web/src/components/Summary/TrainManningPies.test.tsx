// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'
import type { ReactNode } from 'react'

import { afterEach, describe, expect, it, vi } from 'vitest'

import TrainManningPies from './TrainManningPies'

vi.mock('./ManningPieChart', async () => {
  const { createElement } = await import('react')
  return {
    default: (props: { title: ReactNode; percent: number | null; size: number }) =>
      createElement(
        'div',
        {
          'data-testid': 'pie',
          'data-percent': String(props.percent),
          'data-size': String(props.size),
        },
        props.title,
      ),
  }
})

function pies() {
  return screen.getAllByTestId('pie').map((pie) => ({
    title: pie.textContent,
    percent: pie.getAttribute('data-percent'),
    size: pie.getAttribute('data-size'),
  }))
}

afterEach(() => {
  cleanup()
  vi.resetAllMocks()
})

describe('TrainManningPies', () => {
  it('feeds historical overall, M1/M2 and M3/M4 percentages into the right pie', () => {
    render(
      <TrainManningPies
        manningPercent={50}
        m1m2ManningPercent={80}
        m3m4ManningPercent={20}
      />,
    )
    expect(pies()).toEqual([
      { title: 'M1M2M3M4', percent: '50', size: '300' },
      { title: 'M1M2', percent: '80', size: '160' },
      { title: 'M3M4', percent: '20', size: '160' },
    ])
  })

  it('renders the line badges in route colours', () => {
    render(
      <TrainManningPies
        manningPercent={50}
        m1m2ManningPercent={80}
        m3m4ManningPercent={20}
      />,
    )
    const m1 = screen.getAllByText('M1')[0]
    expect(m1.className).toBe('route-badge')
    expect(m1.style.backgroundColor).toBe('rgb(0, 125, 85)')
  })

  it('passes null to every pie when there is no running time', () => {
    render(
      <TrainManningPies
        manningPercent={null}
        m1m2ManningPercent={null}
        m3m4ManningPercent={null}
      />,
    )
    expect(pies().map((pie) => pie.percent)).toEqual(['null', 'null', 'null'])
  })

  it('passes null only to the group without running time', () => {
    render(
      <TrainManningPies
        manningPercent={50}
        m1m2ManningPercent={80}
        m3m4ManningPercent={null}
      />,
    )
    expect(pies().map((pie) => pie.percent)).toEqual(['50', '80', 'null'])
  })

  it('passes 0 through as 0, not as null', () => {
    render(
      <TrainManningPies
        manningPercent={0}
        m1m2ManningPercent={0}
        m3m4ManningPercent={0}
      />,
    )
    expect(pies().map((pie) => pie.percent)).toEqual(['0', '0', '0'])
  })
})
