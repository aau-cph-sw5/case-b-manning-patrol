/** Provide the topbar link from the shift summary to the adjustment form. */

type ButtonToAdjustmentsProps = {
  /** Shift date (YYYY-MM-DD) carried to the form so it can link back. */
  day: string
}

/**
 * Render the topbar link that opens `/summary/adjustments` for the selected
 * shift with a full page load.
 */
export default function ButtonToAdjustments({ day }: ButtonToAdjustmentsProps) {
  return (
    <a
      className="summary-edit-button"
      href={`/summary/adjustments?day=${encodeURIComponent(day)}`}>
      Tilføj justering
    </a>
  )
}
