/** Provide the toolbar link to historical compliance reports. */
import { canViewHistoricalData } from '../api/auth'

/** Link to the report page when the configured role can request historical data. */
export default function ButtonToComplianceReport() {
  if (!canViewHistoricalData()) return null

  return <a className="topbar-button" href="/compliance-report">Compliance rapport</a>
}
