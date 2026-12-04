/** Explain the calculations and event sources used to reconstruct a shift report. */
import ComplianceReportSection from './ComplianceReportSection'
import type { ReportSectionId } from './complianceReportSections'

/** Describe the backend's staffing and patrol rules and the data available when fetched. */
export default function ComplianceReportNotes({ excludedSections }: {
  excludedSections: ReadonlySet<ReportSectionId>
}) {
  return (
    <>
      <ComplianceReportSection id="report-calculation" excludedSections={excludedSections}>
        <p>
          Togbemanding beregnes som bemandet tid divideret med driftstid. For en linjegruppe
          eller hele flåden summeres tiderne før divisionen. Driftstiden regnes fra vagtens
          start til vurderingstidspunktet. Overlappende bemanding på samme tog tæller én gang.
        </p>
        <p>
          Perron og forhal vurderes hver for sig. Et besøg tæller efter mindst 10 sekunder
          ved perronens beacon eller 20 sekunder ved forhallens beacon. Området er inden for
          fristen de første 60 minutter af vagten og i 60 minutter efter et kvalificeret besøg.
          Rapporten viser hvert områdes status ved vurderingstidspunktet.
        </p>
      </ComplianceReportSection>
      <ComplianceReportSection id="report-data-basis" excludedSections={excludedSections}>
        <p>
          Backend genskaber rapporten fra hændelsesloggen med tidspunkter fra stewardernes
          enheder og referencedata om stationer, tog og linjer. Rapporten bruger de
          registrerede hændelser, der var tilgængelige ved hentning. En ny hentning kan
          derfor medtage sent modtagne hændelser.
        </p>
        <p>
          Hændelser og rettelser bliver tilføjet til en log med en hashkæde.
          Kædens integritet kan kontrolleres særskilt.
        </p>
      </ComplianceReportSection>
    </>
  )
}
