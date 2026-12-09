/** Format timestamps and staffing percentages for the historical report. */

const shiftTime = new Intl.DateTimeFormat('da-DK', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'Europe/Copenhagen',
})

const manningPercent = new Intl.NumberFormat('da-DK', {
  style: 'percent',
  maximumFractionDigits: 1,
})

/** Format an ISO 8601 timestamp in Copenhagen local time. */
export function formatReportTime(value: string): string {
  return shiftTime.format(new Date(value))
}

/** Format a percentage from 0 to 100, or describe the absence of running time. */
export function formatReportManning(percent: number | null): string {
  return percent === null ? 'Ingen køretid' : manningPercent.format(percent / 100)
}
