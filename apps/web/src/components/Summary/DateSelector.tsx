import { useId, useRef, useState, useEffect } from 'react'
import type { ChangeEvent, MouseEvent } from 'react'
import { FaRegCalendarAlt } from 'react-icons/fa'
import './DateSelector.css'

type DateSelectorProps = {
  value: string
  maxDate: string
  onDateChange: (date: string) => void
}

export default function DateSelector({
  value,
  maxDate,
  onDateChange,
}: DateSelectorProps) {
  const inputId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const rootRef = useRef<HTMLDivElement>(null)
  const errorId = useId()
  const [error, setError] = useState<string | null>(null)
  const [draft, setDraft] = useState(value)
  const [prevValue, setPrevValue] = useState(value)

  // Keep the draft in sync when the value changes from outside: adjust during
  // render instead of in an effect
  if (prevValue !== value) {
    setPrevValue(value)
    setDraft(value)
  }

  useEffect(() => {
    const closeOnOutsideClick = (event:PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(event.target as Node)) {
        if (document.activeElement instanceof HTMLElement) {
          document.activeElement.blur()
        }
      }
    }
    document.addEventListener('pointerdown', closeOnOutsideClick)
      return () => document.removeEventListener( 'pointerdown', closeOnOutsideClick)
  }, [])

  /** Open the native calendar dropdown; focus the input where showPicker is unavailable. */
  const openCalendar = () => {
    const input = inputRef.current
    if (!input) return
    input.focus()
    if (typeof input.showPicker === 'function') {
      try {
        input.showPicker()
        return
      } catch {
        // Browser rejected showPicker here; fall back to focusing the input.
      }
    }
  }

  /** Block the native calendar popup that opens from the click default action; mouse-down is left alone so clicking a DD/MM/YYYY segment still selects it for editing. */
  const blockPickerClick = (event: MouseEvent<HTMLInputElement>) => {
    event.preventDefault()
  }

  const handleDateChange = (event: ChangeEvent<HTMLInputElement>) => {
    const date = event.currentTarget.value
    setDraft(date)
    if (date == ''){
      setError(null)
      return;
    }
    if (date > maxDate) {
      setError("Ugyldig dato")
      return
    }
    setError(null)
    onDateChange(date)
  }

  return (
    <div className="date-selector" ref={rootRef}>
      <label className="date-selector__label" htmlFor={inputId}>
        Vis oversigt for:
      </label>
      <div className = "date-selector__control">
        <div className="date-selector__field">
          <input
            id={inputId}
            ref={inputRef}
            className="date-selector__input"
            type="date"
            value={draft}
            max={maxDate}
            onClick={blockPickerClick}
            onChange={handleDateChange}
            aria-invalid={error !== null}
            aria-describedby={error === null ? undefined : errorId}
          />
          <button
            type="button"
            className="date-selector__icon"
            onMouseDown={(event) => event.preventDefault()}
            onClick={openCalendar}
          >
            <FaRegCalendarAlt aria-hidden="true" />
          </button>
        </div>
        {error !== null && (
            <p id={errorId} className="date-selector__error" role="alert" >
              {error}
            </p>
        )}
      </div>
    </div>
  )
}
