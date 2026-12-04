/** Choose which report sections to include when opening the browser's print dialog. */
import { useId, useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { flushSync } from 'react-dom'
import { reportSections, reportSectionIds } from './complianceReportSections'
import type { ReportSectionId } from './complianceReportSections'
import './ComplianceReportPrintDialog.css'

/** Confirm at least one section before printing and discard edits on cancel. */
export default function ComplianceReportPrintDialog({ excludedSections, onApply }: {
  excludedSections: ReadonlySet<ReportSectionId>
  onApply: (selection: ReadonlySet<ReportSectionId>) => void
}) {
  const titleId = useId()
  const dialog = useRef<HTMLDialogElement>(null)
  const [draft, setDraft] = useState(excludedSections)

  function openDialog() {
    setDraft(excludedSections)
    dialog.current?.showModal()
  }

  function toggleSection(id: ReportSectionId, checked: boolean) {
    const nextDraft = new Set(draft)
    if (checked) nextDraft.delete(id)
    else nextDraft.add(id)
    setDraft(nextDraft)
  }

  /** Commit the selection before the browser reads the print layout. */
  function printReport(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (draft.size === reportSectionIds.length) return

    dialog.current?.close()
    flushSync(() => onApply(draft))
    window.print()
  }

  return (
    <>
      <button type="button" aria-haspopup="dialog" onClick={openDialog}>
        Udskriv / gem som PDF
      </button>
      <dialog ref={dialog} className="compliance-report-print-dialog" aria-labelledby={titleId}>
        <h2 id={titleId}>Vælg afsnit til PDF</h2>
        <form onSubmit={printReport}>
          <fieldset>
            <legend>Afsnit, der skal med</legend>
            {reportSectionIds.map((id) => {
              const { number, title } = reportSections[id]
              return (
                <label key={id}>
                  <input
                    type="checkbox"
                    checked={!draft.has(id)}
                    onChange={(event) => toggleSection(id, event.currentTarget.checked)}
                  />
                  {number}. {title}
                </label>
              )
            })}
          </fieldset>
          <div className="compliance-report-print-actions">
            <button type="button" onClick={() => dialog.current?.close()}>Annuller</button>
            <button type="submit" disabled={draft.size === reportSectionIds.length}>Fortsæt til udskrift</button>
          </div>
        </form>
      </dialog>
    </>
  )
}
