/**
 * The three train manning pies on the summary page (all lines, M1/M2, M3/M4),
 * fed live by the trains SSE stream.
 */
import { useTrainStream } from '@/hooks/useTrainStream'
import { LINE_GROUP_ROUTES, ROUTE_COLORS } from '@/utils/lineGroup'
import ManningPieChart from './ManningPieChart'

/**
 * Render line badges styled like the dashboard's, one pill per line, with
 * extra space between line groups.
 *
 * @param groups - Lines per group, e.g. [['M1', 'M2'], ['M3', 'M4']].
 */
function LineBadges({ groups }: { groups: string[][] }) {
  return (
    <span className="line-badges">
      {groups.map((group) => (
        <span key={group.join('-')} className="line-badge-group">
          {group.map((line) => (
            <span
              key={line}
              className="route-badge"
              style={{
                backgroundColor: ROUTE_COLORS[line] ?? '#686868',
                color: line === 'M2' ? '#000000' : '#ffffff',
              }}
            >
              {line}
            </span>
          ))}
        </span>
      ))}
    </span>
  )
}

/**
 * Render the overall pie large on the left and the two line group pies
 * stacked on the right. Shows the last saved update until the stream sends
 * one, and a notice while the connection is down.
 */
export default function TrainManningPies() {
  const { trainsUpdate, error } = useTrainStream()

  return (
    <section className=" card train-manning-pies">
      {error && <p className="stream-error">Forbindelsen er afbrudt, prøver igen…</p>}
      <ManningPieChart
        title={<LineBadges groups={[LINE_GROUP_ROUTES['M1/M2'], LINE_GROUP_ROUTES['M3/M4']]} />}
        percent={trainsUpdate?.manning_percent ?? null}
        size={300}
      />
      <div className="train-manning-pies-groups">
        <ManningPieChart
          title={<LineBadges groups={[LINE_GROUP_ROUTES['M1/M2']]} />}
          percent={trainsUpdate?.m1m2_manning_percent ?? null}
          size={160}
        />
        <ManningPieChart
          title={<LineBadges groups={[LINE_GROUP_ROUTES['M3/M4']]} />}
          percent={trainsUpdate?.m3m4_manning_percent ?? null}
          size={160}
        />
      </div>
    </section>
  )
}
