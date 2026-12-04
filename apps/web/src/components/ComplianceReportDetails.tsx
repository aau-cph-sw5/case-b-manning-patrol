/** Provide train and station detail tables for a historical shift. */
import { areaLabel } from '../api/patrolAreaLabel'
import type { ReportData } from '../api/reportDataApi'
import { LINE_GROUPS, LINE_GROUP_ROUTES } from '../utils/lineGroup'
import { formatReportManning, formatReportTime } from '../utils/reportFormat'
import ComplianceReportSection from './ComplianceReportSection'
import type { ReportSectionId } from './complianceReportSections'
import './ComplianceReportDetails.css'

const trainOrder = new Intl.Collator('da-DK', { numeric: true })
const ungroupedLabel = 'Uden linjegruppe'

/** Order trains numerically by slug and list each train in exactly one group. */
function groupTrains(trains: ReportData['trains']) {
  const groups = new Map<string, ReportData['trains']>(
    [...LINE_GROUPS, LINE_GROUPS.join(' og '), ungroupedLabel].map((label) => [label, []]),
  )

  for (const train of trains.toSorted((first, second) => trainOrder.compare(first.slug, second.slug))) {
    const labels = LINE_GROUPS.filter((group) =>
      train.line.some((line) => LINE_GROUP_ROUTES[group].includes(line)),
    )
    groups.get(labels.join(' og ') || ungroupedLabel)?.push(train)
  }

  return [...groups].filter(([, trainsInGroup]) => trainsInGroup.length > 0)
}

/** Show hours, minutes and seconds without truncating shifts longer than a day. */
function formatDuration(seconds: number): string {
  const wholeSeconds = Math.round(seconds)
  const hours = Math.floor(wholeSeconds / 3600)
  const minutes = Math.floor(wholeSeconds / 60) % 60
  return `${hours} t ${minutes} min ${wholeSeconds % 60} sek`
}

function TrainTable({ trains }: { trains: ReportData['trains'] }) {
  if (trains.length === 0) return <p>Ingen togdata for vagten.</p>

  return (
    <div className="compliance-report-table">
      <table aria-labelledby="report-trains">
        <thead>
          <tr>
            <th scope="col">Tog</th>
            <th scope="col">Linjer</th>
            <th scope="col">Bemandet tid</th>
            <th scope="col">Driftstid</th>
            <th scope="col">Bemandingsandel</th>
          </tr>
        </thead>
        {groupTrains(trains).map(([label, group]) => (
          <tbody key={label}>
            <tr className="compliance-report-group">
              <th scope="rowgroup" colSpan={5}>{label}</th>
            </tr>
            {group.map((train) => (
              <tr key={train.train_id}>
                <th scope="row">{train.slug}</th>
                <td>{train.line.join(', ') || '—'}</td>
                <td>{formatDuration(train.manned_time)}</td>
                <td>{formatDuration(train.running_time)}</td>
                <td>{formatReportManning(train.manned_ratio === null ? null : train.manned_ratio * 100)}</td>
              </tr>
            ))}
          </tbody>
        ))}
      </table>
    </div>
  )
}

function StationRows({ station }: { station: ReportData['stations'][number] }) {
  return (
    <tbody className="compliance-report-station">
      {station.areas.map((area, index) => (
        <tr key={area.area_id} data-coverage={area.coverage_status}>
          {index === 0 && (
            <>
              <th scope="rowgroup" rowSpan={station.areas.length}>{station.name}</th>
              <td rowSpan={station.areas.length}>{station.line.join(', ') || '—'}</td>
            </>
          )}
          <td>{areaLabel(station.areas, index)}</td>
          <td>{area.coverage_status === 'overdue' ? 'Overskredet' : 'Inden for fristen'}</td>
        </tr>
      ))}
    </tbody>
  )
}

function StationTable({ stations }: { stations: ReportData['stations'] }) {
  const stationsWithAreas = stations.filter((station) => station.areas.length > 0)
  if (stationsWithAreas.length === 0) return <p>Ingen patruljeområder i rapporten.</p>

  return (
    <div className="compliance-report-table">
      <table aria-labelledby="report-patrol" aria-describedby="report-patrol-time">
        <thead>
          <tr>
            <th scope="col">Station</th>
            <th scope="col">Linjer</th>
            <th scope="col">Område</th>
            <th scope="col">Status</th>
          </tr>
        </thead>
        {stationsWithAreas.map((station) => <StationRows key={station.station_id} station={station} />)}
      </table>
    </div>
  )
}

/** Render the selected shift's staffing totals and each patrol area's status at evaluation time. */
export default function ComplianceReportDetails({ report, excludedSections }: {
  report: ReportData
  excludedSections: ReadonlySet<ReportSectionId>
}) {
  return (
    <>
      <ComplianceReportSection id="report-patrol" excludedSections={excludedSections}>
        <p id="report-patrol-time">
          Status pr. område ved <time dateTime={report.as_of}>{formatReportTime(report.as_of)}</time> (dansk tid).
        </p>
        <StationTable stations={report.stations} />
      </ComplianceReportSection>
      <ComplianceReportSection id="report-trains" excludedSections={excludedSections}>
        <TrainTable trains={report.trains} />
      </ComplianceReportSection>
    </>
  )
}
