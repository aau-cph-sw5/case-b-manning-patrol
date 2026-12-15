// @vitest-environment jsdom
import { cleanup, render, screen } from '@testing-library/react'

import { afterEach, describe, expect, it } from 'vitest'

import ButtonToAdjustments from './ButtonToAdjustments'

afterEach(cleanup)

describe('ButtonToAdjustments', () => {
  it('links to the adjustment form carrying the selected day', () => {
    render(<ButtonToAdjustments day="2026-09-21" />)

    const link = screen.getByRole('link', { name: 'Tilføj justering' })
    expect(link.getAttribute('href')).toBe('/summary/adjustments?day=2026-09-21')
  })
})
