// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import { afterEach, describe, expect, it, vi } from 'vitest'

import OptionSelect, { type SelectOption } from './OptionSelect'

afterEach(cleanup)

const OPTIONS: SelectOption[] = [
  { value: '660e8400-e29b-41d4-a716-446655440001', label: 'Bella Center (platform)' },
  { value: '660e8400-e29b-41d4-a716-446655440002', label: 'Vestamager (forhal)' },
  { value: '660e8400-e29b-41d4-a716-446655440101', label: 'train-1' },
]

function renderSelect(onChange = vi.fn(), value = '') {
  render(
    <OptionSelect
      id="picker"
      options={OPTIONS}
      loadError={null}
      placeholder="Vælg…"
      value={value}
      onChange={onChange}
    />,
  )
  return onChange
}

describe('OptionSelect', () => {
  it('opens the list downward on click and selects an option', () => {
    const onChange = renderSelect()

    expect(screen.getByRole('button').getAttribute('aria-expanded')).toBe('false')
    fireEvent.click(screen.getByRole('button', { name: 'Vælg…' }))

    expect(screen.getByRole('button').getAttribute('aria-expanded')).toBe('true')
    const listbox = screen.getByRole('listbox')
    expect(listbox.className).toContain('option-select__list')

    fireEvent.click(screen.getByRole('option', { name: 'Bella Center (platform)' }))

    expect(onChange).toHaveBeenCalledWith(OPTIONS[0].value)
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('shows the selected option label on the toggle', () => {
    renderSelect(vi.fn(), OPTIONS[2].value)

    expect(screen.getByRole('button', { name: 'train-1' })).toBeTruthy()
  })

  it('closes on Escape and supports arrow keys + Enter', () => {
    const onChange = renderSelect()
    const toggle = screen.getByRole('button', { name: 'Vælg…' })

    fireEvent.keyDown(toggle, { key: 'ArrowDown' })
    expect(screen.getByRole('listbox')).toBeTruthy()

    fireEvent.keyDown(toggle, { key: 'ArrowDown' })
    fireEvent.keyDown(toggle, { key: 'Enter' })
    expect(onChange).toHaveBeenCalledWith(OPTIONS[1].value)

    fireEvent.click(screen.getByRole('button'))
    fireEvent.keyDown(screen.getByRole('button'), { key: 'Escape' })
    expect(screen.queryByRole('listbox')).toBeNull()
  })

  it('shows the loading error in the disabled toggle while options load', () => {
    render(
      <OptionSelect
        id="picker"
        options={null}
        loadError="Kunne ikke hente listen."
        placeholder="Vælg…"
        value=""
        onChange={() => {}}
      />,
    )

    const toggle = screen.getByRole('button', { name: 'Kunne ikke hente listen.' })
    expect(toggle).toHaveProperty('disabled', true)
  })
})
