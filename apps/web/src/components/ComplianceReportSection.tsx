/** Provide the numbered headings and print visibility for report sections. */
import type { ReactNode } from 'react'
import { reportSections } from './complianceReportSections'
import type { ReportSectionId } from './complianceReportSections'

/** Render a section on screen and hide it in print when excluded from the export. */
export default function ComplianceReportSection({ id, excludedSections, children }: {
  id: ReportSectionId
  excludedSections: ReadonlySet<ReportSectionId>
  children: ReactNode
}) {
  const { number, title } = reportSections[id]

  return (
    <section
      className="card compliance-report-result"
      aria-labelledby={id}
      data-print-excluded={excludedSections.has(id) ? '' : undefined}
    >
      <h2 id={id}>{number}. {title}</h2>
      {children}
    </section>
  )
}
