/** Define the report section headings shared by the page and the print dialog. */

/** Keep section numbers stable when only part of the report is printed. */
export const reportSections = {
  'report-period': { number: 1, title: 'Rapportperiode' },
  'report-manning': { number: 2, title: 'Togbemanding' },
  'report-patrol': { number: 3, title: 'Stationspatruljering' },
  'report-trains': { number: 4, title: 'Togdetaljer' },
  'report-calculation': { number: 5, title: 'Beregningsgrundlag' },
  'report-data-basis': { number: 6, title: 'Datagrundlag og integritet' },
} as const

/** Identify a section in the report and its print options. */
export type ReportSectionId = keyof typeof reportSections

/** List the section IDs in display order. */
export const reportSectionIds = Object.keys(reportSections) as ReportSectionId[]
