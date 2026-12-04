/** Page at `/summary/adjustments` for appending an adjustment event to the summary's shift. */
import './AdjustmentForm.css'
import '../EditButton.css'

import { useId } from 'react'

import type { FactType } from '@/api/adjustmentApi'

import OptionSelect from './OptionSelect.tsx'
import {
  FACT_TYPES,
  requiresBeacon,
  useAdjustmentForm,
  type RemoteOptions,
} from './useAdjustmentForm.ts'

/** Read the shift date carried over from the summary page, defaulting to yesterday. */
function shiftDayFromLocation(): string {
  const today = new Date().toISOString().slice(0, 10)
  const yesterday = new Date(`${today}T00:00:00Z`)
  yesterday.setUTCDate(yesterday.getUTCDate() - 1)
  return (
    new URLSearchParams(window.location.search).get('day') ??
    yesterday.toISOString().slice(0, 10)
  )
}

/** Render a field's error message as an alert, or nothing when there is none. */
function FieldError({ message }: { message: string | null | undefined }) {
  if (!message) return null
  return (
    <p className="adjustment-error" role="alert">
      {message}
    </p>
  )
}

type SelectFieldProps = {
  label: string
  /** Grid area class placing the field in the form layout. */
  area: string
  /** Options to choose from, plus the load failure shown under the field. */
  source: RemoteOptions
  placeholder: string
  value: string
  onChange: (value: string) => void
  error?: string
}

/** Render a labelled dropdown with its load error and validation error below it. */
function SelectField({ label, area, source, placeholder, value, onChange, error }: SelectFieldProps) {
  const id = useId()
  return (
    <div className={`adjustment-field ${area}`}>
      <label htmlFor={id}>{label}</label>
      <OptionSelect
        id={id}
        options={source.options}
        loadError={source.error}
        placeholder={placeholder}
        value={value}
        onChange={onChange}
        invalid={error !== undefined}
      />
      <FieldError message={source.error} />
      <FieldError message={error} />
    </div>
  )
}

type TextFieldProps = {
  label: string
  /** `textarea` renders a three-row text area; any other value is an `<input>` type. */
  type: 'date' | 'time' | 'text' | 'textarea'
  value: string
  onChange: (value: string) => void
  error?: string
  /** Extra class, e.g. the grid area placing the field in the form layout. */
  className?: string
  placeholder?: string
}

/** Render a labelled input or text area with its validation error below it. */
function TextField({ label, type, value, onChange, error, className, placeholder }: TextFieldProps) {
  const id = useId()
  const common = {
    id,
    value,
    placeholder,
    'aria-invalid': error !== undefined,
  }
  return (
    <div className={className ? `adjustment-field ${className}` : 'adjustment-field'}>
      <label htmlFor={id}>{label}</label>
      {type === 'textarea' ? (
        <textarea {...common} rows={3} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input {...common} type={type} onChange={(e) => onChange(e.target.value)} />
      )}
      <FieldError message={error} />
    </div>
  )
}

const FACT_TYPE_SOURCE: RemoteOptions = { options: FACT_TYPES, error: null }

/** The state and handlers `useAdjustmentForm` returns. */
type AdjustmentFormState = ReturnType<typeof useAdjustmentForm>

/** Render the steward, fact type and beacon pickers; the beacon picker only for connect/disconnect. */
function WhatFields({ form }: { form: AdjustmentFormState }) {
  const { values, setField, errors } = form
  return (
    <>
      <SelectField
        label="Steward"
        area="adjustment-area-steward"
        source={form.stewards}
        placeholder="Vælg steward…"
        value={values.androidId}
        onChange={(value) => setField('androidId', value)}
        error={errors.android_id}
      />
      <SelectField
        label="Korrigeret hændelse"
        area="adjustment-area-fact"
        source={FACT_TYPE_SOURCE}
        placeholder="Vælg hændelse…"
        value={values.factType}
        onChange={(value) => setField('factType', value as FactType)}
      />
      {requiresBeacon(values.factType) && (
        <SelectField
          label="Beacon"
          area="adjustment-area-beacon"
          source={form.beacons}
          placeholder="Vælg beacon…"
          value={values.beaconId}
          onChange={(value) => setField('beaconId', value)}
          error={errors.beacon_id}
        />
      )}
    </>
  )
}

/** Render the date, time, reason and optional target event fields. */
function DetailFields({ form }: { form: AdjustmentFormState }) {
  const { values, setField, errors } = form
  return (
    <>
      <div className="adjustment-when adjustment-area-when">
        <TextField
          label="Dato for hændelsen"
          type="date"
          value={values.occurredDate}
          onChange={(value) => setField('occurredDate', value)}
          error={errors.occurred_date}
        />
        <TextField
          label="Tidspunkt for hændelsen"
          type="time"
          value={values.occurredTime}
          onChange={(value) => setField('occurredTime', value)}
          error={errors.occurred_time}
        />
      </div>
      <TextField
        label="Begrundelse"
        type="textarea"
        className="adjustment-area-reason"
        value={values.reason}
        onChange={(value) => setField('reason', value)}
        error={errors.reason}
      />
      <TextField
        label="Målhændelse (valgfri, target_event_id)"
        type="text"
        className="adjustment-area-target"
        value={values.targetEventId}
        onChange={(value) => setField('targetEventId', value)}
        placeholder="770e8400-e29b-41d4-a716-446655440002"
        error={errors.target_event_id}
      />
    </>
  )
}

type AdjustmentFieldsProps = {
  form: AdjustmentFormState
  backToSummary: string
}

/** Render the form with its fields, the submit error and the save/cancel actions. */
function AdjustmentFields({ form, backToSummary }: AdjustmentFieldsProps) {
  const needsBeacon = requiresBeacon(form.values.factType)
  return (
    <form
      className={`adjustment-form${needsBeacon ? '' : ' adjustment-form--no-beacon'}`}
      onSubmit={form.handleSubmit}
      noValidate>
      <WhatFields form={form} />
      <DetailFields form={form} />
      {form.submitError && (
        <p className="adjustment-error adjustment-area-error" role="alert">
          {form.submitError}
        </p>
      )}
      <div className="adjustment-actions adjustment-area-actions">
        <button type="submit" className="adjustment-submit" disabled={form.submitting}>
          {form.submitting ? 'Gemmer…' : 'Gem justering'}
        </button>
        <a className="adjustment-cancel" href={backToSummary}>
          Annuller
        </a>
      </div>
    </form>
  )
}

/**
 * Render the page that appends one adjustment event to the event store.
 *
 * The original recorded event is never modified: the correction is appended as
 * a separate event. After a successful save the form is replaced by a
 * confirmation with the new adjustment's id and a link back to the summary
 * for the same day.
 */
export default function AdjustmentForm() {
  const day = shiftDayFromLocation()
  const backToSummary = `/summary?day=${encodeURIComponent(day)}`
  const form = useAdjustmentForm()

  return (
    <div className="adjustment-page">
      <header className="adjustment-topbar">
        <div className="brand">
          <span className="logo">METRO</span>
        </div>
        <nav className="topbar-right" aria-label="Visninger">
          <a className="summary-edit-button" href={backToSummary}>
            Tilbage til oversigten
          </a>
        </nav>
      </header>
      <main className="adjustment-content">
        <h1>Tilføj justering</h1>
        {form.stored ? (
          <div className="adjustment-success" role="status">
            <p>Justeringen er gemt (id: {form.stored.adjustment_id}).</p>
            <p>
              <a href={backToSummary}>Tilbage til oversigten for {day}</a>
            </p>
          </div>
        ) : (
          <AdjustmentFields form={form} backToSummary={backToSummary} />
        )}
      </main>
    </div>
  )
}
