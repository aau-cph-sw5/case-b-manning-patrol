/** State, validation and submission for the adjustment form, kept apart from its markup. */

import { useEffect, useState } from 'react'
import type { FormEvent } from 'react'

import {
  postAdjustment,
  type AdjustmentEventCreate,
  type AdjustmentEventStored,
  type FactType,
} from '@/api/adjustmentApi'
import { getBeacons, type Beacon } from '@/api/beaconsApi'
import { getStewards, type Steward } from '@/api/stewardsApi'

import type { SelectOption } from './OptionSelect.tsx'

/** The fact types an operator can correct, with their Danish labels. */
export const FACT_TYPES: { value: FactType; label: string }[] = [
  { value: 'connect', label: 'Tilslutning til beacon' },
  { value: 'disconnect', label: 'Afbrydelse fra beacon' },
  { value: 'shift_start', label: 'Vagt start' },
  { value: 'shift_stop', label: 'Vagt slut' },
]

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/
const TIME_PATTERN = /^\d{2}:\d{2}/

const BEACON_FACTS: FactType[] = ['connect', 'disconnect']

/** What the operator has typed or picked so far. */
export interface AdjustmentFormValues {
  androidId: string
  factType: FactType
  /** Ignored unless the fact type needs a beacon (connect or disconnect). */
  beaconId: string
  /** YYYY-MM-DD, local date. */
  occurredDate: string
  /** HH:MM, local time. */
  occurredTime: string
  reason: string
  /** Empty means no target event. */
  targetEventId: string
}

/** Validation messages per field, keyed by the contract's field names; a missing key means valid. */
export type FieldErrors = Partial<
  Record<
    | 'android_id'
    | 'beacon_id'
    | 'occurred_date'
    | 'occurred_time'
    | 'reason'
    | 'target_event_id',
    string
  >
>

/** Return true when the fact type carries a beacon (connect or disconnect). */
export function requiresBeacon(factType: FactType): boolean {
  return BEACON_FACTS.includes(factType)
}

/** Today's local date as YYYY-MM-DD, the default for the occurrence date field. */
function todayDateString(): string {
  const now = new Date()
  const year = now.getFullYear()
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const day = String(now.getDate()).padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * Combine the occurrence date and time into ISO 8601 with an explicit +00:00
 * offset, e.g. 2026-09-21T10:05:00+00:00; null when either is missing or invalid.
 */
function occurredAtIso({ occurredDate, occurredTime }: AdjustmentFormValues): string | null {
  if (!DATE_PATTERN.test(occurredDate) || !TIME_PATTERN.test(occurredTime)) return null
  const parsed = new Date(`${occurredDate}T${occurredTime}`)
  if (Number.isNaN(parsed.getTime())) return null
  return parsed.toISOString().replace(/\.\d{3}Z$/, '+00:00')
}

/** Return the error's message, or the fallback when it is not an Error. */
function errorMessage(err: unknown, fallback: string): string {
  return err instanceof Error ? err.message : fallback
}

const VALIDATION_RULES: {
  field: keyof FieldErrors
  message: string
  invalid: (values: AdjustmentFormValues) => boolean
}[] = [
  {
    field: 'android_id',
    message: 'Vælg en steward.',
    invalid: (values) => values.androidId === '',
  },
  {
    field: 'beacon_id',
    message: 'Vælg et beacon.',
    invalid: (values) => requiresBeacon(values.factType) && values.beaconId === '',
  },
  {
    field: 'occurred_date',
    message: 'Angiv en dato for hændelsen.',
    invalid: (values) => !DATE_PATTERN.test(values.occurredDate),
  },
  {
    field: 'occurred_time',
    message: 'Angiv et tidspunkt for hændelsen.',
    invalid: (values) => !TIME_PATTERN.test(values.occurredTime),
  },
  {
    field: 'reason',
    message: 'Begrundelsen er påkrævet.',
    invalid: (values) => values.reason.trim() === '',
  },
  {
    field: 'target_event_id',
    message: 'Angiv et gyldigt event-UUID, eller lad feltet være tomt.',
    invalid: (values) => {
      const target = values.targetEventId.trim()
      return target !== '' && !UUID_PATTERN.test(target)
    },
  },
]

/** Return the validation errors for the values; an empty object means the form is valid. */
export function validateAdjustment(values: AdjustmentFormValues): FieldErrors {
  const errors: FieldErrors = {}
  for (const rule of VALIDATION_RULES) {
    if (rule.invalid(values)) errors[rule.field] = rule.message
  }
  return errors
}

/** Build the POST body; beacon_id is null for facts without a beacon, target_event_id null when blank. */
function toPayload(
  values: AdjustmentFormValues,
  { author, occurredAt }: { author: string; occurredAt: string },
): AdjustmentEventCreate {
  const target = values.targetEventId.trim()
  return {
    android_id: values.androidId,
    corrected_fact: {
      fact_type: values.factType,
      beacon_id: requiresBeacon(values.factType) ? values.beaconId : null,
      occurred_at: occurredAt,
    },
    reason: values.reason.trim(),
    author,
    target_event_id: target === '' ? null : target,
  }
}

/** Options for a dropdown loaded from the backend; options is null while loading or after a failure. */
export interface RemoteOptions {
  options: SelectOption[] | null
  /** The load failure message, or null while loading or after success. */
  error: string | null
}

/**
 * Load a list once on mount and map it to dropdown options.
 *
 * `load` and `toOption` must be stable (module-level) so the effect runs once.
 * A response arriving after unmount is ignored.
 */
function useRemoteOptions<T>(
  load: () => Promise<T[]>,
  toOption: (item: T) => SelectOption,
  fallbackError: string,
): RemoteOptions {
  const [options, setOptions] = useState<SelectOption[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    let cancelled = false
    load()
      .then((list) => {
        if (!cancelled) setOptions(list.map(toOption))
      })
      .catch((err: unknown) => {
        if (!cancelled) setError(errorMessage(err, fallbackError))
      })
    return () => {
      cancelled = true
    }
  }, [load, toOption, fallbackError])

  return { options, error }
}

const stewardOption = (steward: Steward): SelectOption => ({
  value: steward.android_id,
  label: steward.label,
})

const beaconOption = (beacon: Beacon): SelectOption => ({
  value: beacon.beacon_id,
  label: beacon.label,
})

/**
 * Hold the adjustment form's state and submit it to POST /api/v2/adjustment.
 *
 * Fetches GET /api/v2/stewards and GET /api/v2/beacons once on mount.
 * `author` has no authenticated UUID in this client yet, so a random UUID is
 * generated once per page load and reused for every submission from it.
 * `stored` is null until the backend accepts the adjustment; a rejected POST
 * sets `submitError` to the backend's message instead.
 */
export function useAdjustmentForm() {
  const [author] = useState(() => crypto.randomUUID())
  const stewards = useRemoteOptions(getStewards, stewardOption, 'Kunne ikke hente stewards.')
  const beacons = useRemoteOptions(getBeacons, beaconOption, 'Kunne ikke hente beacons.')
  const [values, setValues] = useState<AdjustmentFormValues>(() => ({
    androidId: '',
    factType: 'connect',
    beaconId: '',
    occurredDate: todayDateString(),
    occurredTime: '',
    reason: '',
    targetEventId: '',
  }))
  const [errors, setErrors] = useState<FieldErrors>({})
  const [submitError, setSubmitError] = useState<string | null>(null)
  const [submitting, setSubmitting] = useState(false)
  const [stored, setStored] = useState<AdjustmentEventStored | null>(null)

  function setField<K extends keyof AdjustmentFormValues>(
    field: K,
    value: AdjustmentFormValues[K],
  ) {
    setValues((current) => ({ ...current, [field]: value }))
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    setSubmitError(null)

    const next = validateAdjustment(values)
    setErrors(next)
    const occurredAt = occurredAtIso(values)
    if (Object.keys(next).length > 0 || occurredAt === null) return

    setSubmitting(true)
    try {
      setStored(await postAdjustment(toPayload(values, { author, occurredAt })))
    } catch (err: unknown) {
      setSubmitError(errorMessage(err, 'Justeringen kunne ikke gemmes.'))
    } finally {
      setSubmitting(false)
    }
  }

  return {
    values,
    setField,
    stewards,
    beacons,
    errors,
    submitError,
    submitting,
    stored,
    handleSubmit,
  }
}
