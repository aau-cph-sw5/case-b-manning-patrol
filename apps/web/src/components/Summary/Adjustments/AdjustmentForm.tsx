/** Page at `/summary/adjustments` for appending an adjustment event to the summary's shift. */
import './AdjustmentForm.css'

import { useEffect, useId, useState } from 'react'
import type { FormEvent } from 'react'

import {
  postAdjustment,
  type AdjustmentEventStored,
  type FactType,
} from '@/api/adjustmentApi'
import { getBeacons, type Beacon } from '@/api/beaconsApi'
import { getStewards, type Steward } from '@/api/stewardsApi'

import OptionSelect from './OptionSelect.tsx'

const FACT_TYPES: { value: FactType; label: string }[] = [
  { value: 'connect', label: 'Tilslutning til beacon' },
  { value: 'disconnect', label: 'Afbrydelse fra beacon' },
  { value: 'shift_start', label: 'Vagt start' },
  { value: 'shift_stop', label: 'Vagt slut' },
]

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

const BEACON_FACTS: FactType[] = ['connect', 'disconnect']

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

/** Today's local date as YYYY-MM-DD, the default for the occurrence date field. */
function todayDateString(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/** Combine a date (YYYY-MM-DD) and time (HH:MM) into ISO 8601 with an explicit +00:00 offset, e.g. 2026-09-21T10:05:00+00:00. */
function toIsoWithOffset(date: string, time: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || !/^\d{2}:\d{2}/.test(time)) return null
  const parsed = new Date(`${date}T${time}`)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString().replace(/\.\d{3}Z$/, '+00:00')
}

type FieldErrors = {
  android_id?: string
  beacon_id?: string
  occurred_date?: string
  occurred_time?: string
  reason?: string
  target_event_id?: string
}

/**
 * Render the form that appends one adjustment event to the event store.
 *
 * The original recorded event is never modified: the correction is appended as
 * a separate event, so the edited state is stored alongside the original.
 * `author` has no authenticated UUID in this client yet, so a random UUID is
 * generated once per page load and reused for every submission from it.
 */
export default function AdjustmentForm() {
  const day = shiftDayFromLocation()
  const backToSummary = `/summary?day=${encodeURIComponent(day)}`

  const [author] = useState(() => crypto.randomUUID())
  const [stewards, setStewards] = useState<Steward[] | null>(null)
  const [stewardsError, setStewardsError] = useState<string | null>(null)
  const [beacons, setBeacons] = useState<Beacon[] | null>(null)
  const [beaconsError, setBeaconsError] = useState<string | null>(null)
  const [androidId, setAndroidId] = useState('')

  useEffect(() => {
    let cancelled = false
    getStewards()
      .then((list) => {
        if (!cancelled) setStewards(list)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setStewardsError(
            err instanceof Error ? err.message : 'Kunne ikke hente stewards.',
          )
        }
      })
    getBeacons()
      .then((list) => {
        if (!cancelled) setBeacons(list)
      })
      .catch((err: unknown) => {
        if (!cancelled) {
          setBeaconsError(
            err instanceof Error ? err.message : 'Kunne ikke hente beacons.',
          )
        }
      })
    return () => {
      cancelled = true
    }
  }, [])
  const [factType, setFactType] = useState<FactType>('connect')
  const [beaconId, setBeaconId] = useState('')
  const [occurredDate, setOccurredDate] = useState(todayDateString)
  const [occurredTime, setOccurredTime] = useState('')
  const [reason, setReason] = useState('')
  const [targetEventId, setTargetEventId] = useState('')
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [stored, setStored] = useState<AdjustmentEventStored | null>(null)

  const androidIdId = useId()
  const factTypeId = useId()
  const beaconIdId = useId()
  const occurredDateId = useId()
  const occurredTimeId = useId()
  const reasonId = useId()
  const targetEventIdId = useId()

  const needsBeacon = BEACON_FACTS.includes(factType)

  /** Validate the form; returns the errors found, empty when the form is valid. */
  function validate(): FieldErrors {
    const next: FieldErrors = {}
    if (androidId === '') {
      next.android_id = 'Vælg en steward.'
    }
    if (needsBeacon && beaconId === '') {
      next.beacon_id = 'Vælg et beacon.'
    }
    if (!/^\d{4}-\d{2}-\d{2}$/.test(occurredDate)) {
      next.occurred_date = 'Angiv en dato for hændelsen.'
    }
    if (!/^\d{2}:\d{2}/.test(occurredTime)) {
      next.occurred_time = 'Angiv et tidspunkt for hændelsen.'
    }
    if (reason.trim() === '') {
      next.reason = 'Begrundelsen er påkrævet.'
    }
    const target = targetEventId.trim()
    if (target !== '' && !UUID_PATTERN.test(target)) {
      next.target_event_id = 'Angiv et gyldigt event-UUID, eller lad feltet være tomt.'
    }
    return next
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitError(null)

    const next = validate()
    setErrors(next)
    if (Object.keys(next).length > 0) return

    const occurredIso = toIsoWithOffset(occurredDate, occurredTime)
    if (occurredIso === null) return

    setSubmitting(true)
    try {
      const result = await postAdjustment({
        android_id: androidId,
        corrected_fact: {
          fact_type: factType,
          beacon_id: needsBeacon ? beaconId : null,
          occurred_at: occurredIso,
        },
        reason: reason.trim(),
        author,
        target_event_id: targetEventId.trim() === '' ? null : targetEventId.trim(),
      })
      setStored(result)
    } catch (err: unknown) {
      setSubmitError(
        err instanceof Error ? err.message : 'Justeringen kunne ikke gemmes.',
      )
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="adjustment-page">
      <header className="adjustment-topbar">
        <div className="brand">
          <span className="logo">METRO</span>
        </div>
        <nav className="topbar-right" aria-label="Visninger">
          <a className="topbar-button" href={backToSummary}>
            Tilbage til oversigten
          </a>
        </nav>
      </header>
      <main className="adjustment-content">
        <h1>Tilføj justering</h1>
        <p className="adjustment-intro">
          Justeringen gemmes som en separat hændelse i det append-only lager;
          den oprindelige hændelse ændres eller slettes ikke. Justeringer kan
          tilføjes for alle datoer, og oversigten genberegnes med justeringen.
        </p>
        {stored ? (
          <div className="adjustment-success" role="status">
            <p>Justeringen er gemt (id: {stored.adjustment_id}).</p>
            <p>
              <a href={backToSummary}>Tilbage til oversigten for {day}</a>
            </p>
          </div>
        ) : (
          <form
            className={`adjustment-form${needsBeacon ? '' : ' adjustment-form--no-beacon'}`}
            onSubmit={handleSubmit}
            noValidate>
            <div className="adjustment-field adjustment-area-steward">
              <label htmlFor={androidIdId}>Steward</label>
              <OptionSelect
                id={androidIdId}
                options={
                  stewards?.map((steward) => ({
                    value: steward.android_id,
                    label: steward.label,
                  })) ?? null
                }
                loadError={stewardsError}
                placeholder="Vælg steward…"
                value={androidId}
                onChange={setAndroidId}
                invalid={errors.android_id !== undefined}
              />
              {stewardsError && (
                <p className="adjustment-error" role="alert">
                  {stewardsError}
                </p>
              )}
              {errors.android_id && (
                <p className="adjustment-error" role="alert">
                  {errors.android_id}
                </p>
              )}
            </div>

            <div className="adjustment-field adjustment-area-fact">
              <label htmlFor={factTypeId}>Korrigeret hændelse</label>
              <OptionSelect
                id={factTypeId}
                options={FACT_TYPES}
                loadError={null}
                placeholder="Vælg hændelse…"
                value={factType}
                onChange={(value) => setFactType(value as FactType)}
              />
            </div>

            {needsBeacon && (
              <div className="adjustment-field adjustment-area-beacon">
                <label htmlFor={beaconIdId}>Beacon</label>
                <OptionSelect
                  id={beaconIdId}
                  options={
                    beacons?.map((beacon) => ({
                      value: beacon.beacon_id,
                      label: beacon.label,
                    })) ?? null
                  }
                  loadError={beaconsError}
                  placeholder="Vælg beacon…"
                  value={beaconId}
                  onChange={setBeaconId}
                  invalid={errors.beacon_id !== undefined}
                />
                {beaconsError && (
                  <p className="adjustment-error" role="alert">
                    {beaconsError}
                  </p>
                )}
                {errors.beacon_id && (
                  <p className="adjustment-error" role="alert">
                    {errors.beacon_id}
                  </p>
                )}
              </div>
            )}

            <div className="adjustment-when adjustment-area-when">
              <div className="adjustment-field">
                <label htmlFor={occurredDateId}>Dato for hændelsen</label>
              <input
                id={occurredDateId}
                type="date"
                value={occurredDate}
                onChange={(e) => setOccurredDate(e.target.value)}
                aria-invalid={errors.occurred_date !== undefined}
              />
              {errors.occurred_date && (
                <p className="adjustment-error" role="alert">
                  {errors.occurred_date}
                </p>
              )}
            </div>

              <div className="adjustment-field">
                <label htmlFor={occurredTimeId}>Tidspunkt for hændelsen</label>
              <input
                id={occurredTimeId}
                type="time"
                value={occurredTime}
                onChange={(e) => setOccurredTime(e.target.value)}
                aria-invalid={errors.occurred_time !== undefined}
              />
              {errors.occurred_time && (
                <p className="adjustment-error" role="alert">
                  {errors.occurred_time}
                </p>
              )}
              </div>
            </div>

            <div className="adjustment-field adjustment-area-reason">
              <label htmlFor={reasonId}>Begrundelse</label>
              <textarea
                id={reasonId}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                rows={3}
                aria-invalid={errors.reason !== undefined}
              />
              {errors.reason && (
                <p className="adjustment-error" role="alert">
                  {errors.reason}
                </p>
              )}
            </div>

            <div className="adjustment-field adjustment-area-target">
              <label htmlFor={targetEventIdId}>
                Målhændelse (valgfri, target_event_id)
              </label>
              <input
                id={targetEventIdId}
                type="text"
                value={targetEventId}
                onChange={(e) => setTargetEventId(e.target.value)}
                placeholder="770e8400-e29b-41d4-a716-446655440002"
                aria-invalid={errors.target_event_id !== undefined}
              />
              {errors.target_event_id && (
                <p className="adjustment-error" role="alert">
                  {errors.target_event_id}
                </p>
              )}
            </div>

            {submitError && (
              <p className="adjustment-error adjustment-area-error" role="alert">
                {submitError}
              </p>
            )}

            <div className="adjustment-actions adjustment-area-actions">
              <button
                type="submit"
                className="adjustment-submit"
                disabled={submitting}>
                {submitting ? 'Gemmer…' : 'Gem justering'}
              </button>
              <a className="adjustment-cancel" href={backToSummary}>
                Annuller
              </a>
            </div>
          </form>
        )}
      </main>
    </div>
  )
}
