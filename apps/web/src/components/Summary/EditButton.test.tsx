// @vitest-environment jsdom
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import EditButton from './EditButton'

afterEach(cleanup)

describe('EditButton', () => {
  it('shows "Rediger" and is not pressed when not editing', () => {
    render(<EditButton editing={false} onToggle={() => {}} />)

    const button = screen.getByRole('button', { name: 'Rediger' })
    expect(button.getAttribute('aria-pressed')).toBe('false')
  })

  it('shows "Færdig" and is pressed when editing', () => {
    render(<EditButton editing={true} onToggle={() => {}} />)

    const button = screen.getByRole('button', { name: 'Færdig' })
    expect(button.getAttribute('aria-pressed')).toBe('true')
  })

  it('calls onToggle when clicked', () => {
    const onToggle = vi.fn()
    render(<EditButton editing={false} onToggle={onToggle} />)

    fireEvent.click(screen.getByRole('button', { name: 'Rediger' }))

    expect(onToggle).toHaveBeenCalledOnce()
  })
})
