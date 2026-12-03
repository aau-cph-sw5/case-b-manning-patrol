/** Generic dropdown that always opens downward with a scrollable list. */

import { useEffect, useRef, useState } from 'react'
import type { KeyboardEvent } from 'react'

import { FaChevronDown } from 'react-icons/fa'

/** One choice in the dropdown. */
export interface SelectOption {
  /** The value reported on selection. */
  value: string
  /** The human-facing text shown in the list and on the toggle. */
  label: string
}

type OptionSelectProps = {
  /** Id for the toggle button, so the form label can point at it. */
  id: string
  /** Options to choose from; null while loading. */
  options: SelectOption[] | null
  /** Error shown in the placeholder while the list failed to load. */
  loadError: string | null
  /** Placeholder shown on the toggle when nothing is selected. */
  placeholder: string
  value: string
  onChange: (value: string) => void
  invalid?: boolean
}

/**
 * Render a picker as a button plus a listbox that opens below the button
 * (never upwards) and scrolls when the list is long.
 *
 * Unlike a native `<select>`, the popup position is fully controlled, so a
 * long list mid-form does not flip the popup over the field. Arrow keys move
 * the highlight, Enter selects it, Escape closes the list, and a click
 * outside closes it too.
 */
export default function OptionSelect({
  id,
  options,
  loadError,
  placeholder,
  value,
  onChange,
  invalid,
}: OptionSelectProps) {
  const [open, setOpen] = useState(false)
  const [highlighted, setHighlighted] = useState(0)
  const rootRef = useRef<HTMLDivElement>(null)
  const listRef = useRef<HTMLUListElement>(null)

  const choices = options ?? []
  const selected = choices.find((option) => option.value === value)

  useEffect(() => {
    if (!open) return
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        setOpen(false)
      }
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
    return () => document.removeEventListener('pointerdown', closeOnOutsideClick)
  }, [open])

  useEffect(() => {
    if (!open) return
    const item = listRef.current?.children[highlighted]
    if (item && typeof item.scrollIntoView === 'function') {
      item.scrollIntoView({ block: 'nearest' })
    }
  }, [open, highlighted])

  function handleKeyDown(event: KeyboardEvent<HTMLButtonElement>) {
    if (!open) {
      if (event.key === 'ArrowDown' || event.key === 'Enter' || event.key === ' ') {
        event.preventDefault()
        setOpen(true)
      }
      return
    }
    if (event.key === 'Escape') {
      setOpen(false)
    } else if (event.key === 'ArrowDown') {
      event.preventDefault()
      setHighlighted((current) => Math.min(current + 1, choices.length - 1))
    } else if (event.key === 'ArrowUp') {
      event.preventDefault()
      setHighlighted((current) => Math.max(current - 1, 0))
    } else if (event.key === 'Enter' && choices[highlighted]) {
      event.preventDefault()
      onChange(choices[highlighted].value)
      setOpen(false)
    }
  }

  return (
    <div className="option-select" ref={rootRef}>
      <button
        type="button"
        id={id}
        className="option-select__toggle"
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-invalid={invalid}
        disabled={options === null}
        onClick={() => setOpen((current) => !current)}
        onKeyDown={handleKeyDown}>
        <span className="option-select__value">
          {options === null
            ? loadError ?? 'Henter…'
            : selected
              ? selected.label
              : placeholder}
        </span>
        <FaChevronDown
          className={`option-select__arrow${open ? ' option-select__arrow--open' : ''}`}
          aria-hidden="true"
        />
      </button>
      {open && options !== null && (
        <ul className="option-select__list" role="listbox" ref={listRef}>
          {choices.map((option, index) => (
            <li
              key={option.value}
              role="option"
              aria-selected={option.value === value}
              className={`option-select__option${
                index === highlighted ? ' option-select__option--active' : ''
              }`}
              onMouseEnter={() => setHighlighted(index)}
              onClick={() => {
                onChange(option.value)
                setOpen(false)
              }}>
              {option.label}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
