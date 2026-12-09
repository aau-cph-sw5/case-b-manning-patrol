/** Format patrol area labels consistently across dashboard and historical data. */
import type { AreaType } from "./dashboardApi"

const AREA_LABELS: Record<AreaType, string> = {
  platform: "Perron",
  concourse: "Forhal",
}

/**
 * Return the Danish label for the area at `index`, numbered by position among
 * its kind ("Perron 1", "Perron 2") only when the station has more than one.
 */
export function areaLabel(areas: readonly { area_type: AreaType }[], index: number): string {
  const kind = areas[index].area_type
  const ofSameKind = areas.filter((area) => area.area_type === kind).length
  if (ofSameKind <= 1) {
    return AREA_LABELS[kind]
  }
  const ordinal = areas.slice(0, index + 1).filter((area) => area.area_type === kind).length
  return `${AREA_LABELS[kind]} ${ordinal}`
}
