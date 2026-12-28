import type { GroupMetric, GroupRow } from '@fluxion/insight';
import type { ViewContext, ViewDrawer, WebKit } from '@fluxion/insight/web';
import type { AgentTally } from '@fluxion/pull-requests';
import { NO_VALUE, PARTIAL_LABEL } from '#src/web/format.ts';
import { panelOfKind } from '#src/web/panel-of-kind.ts';

function tallyOf(metric: GroupMetric) {
  return panelOfKind(metric.panels, 'agent-tally');
}

function agentCountText(tally: AgentTally | undefined): string | undefined {
  return tally ? `${tally.agent} of ${tally.judged} agent PRs` : undefined;
}

function countOf(row: GroupRow): number | string {
  return row.noCountedDays ? NO_VALUE : row.n;
}

function Table({ metric, day, periodOf }: ViewContext) {
  const tallies = tallyOf(metric)?.periods ?? {};
  const unjudged = metric.rows.some((row) => tallies[row.period]?.unjudged);
  return (
    <table className="data">
      <thead>
        <tr>
          <th>Period</th>
          <th>Merged PRs judged</th>
          <th>Agent PRs</th>
          <th>{metric.presentation.name}</th>
          {unjudged ? <th>Not judged</th> : null}
        </tr>
      </thead>
      <tbody>
        {metric.rows.map((row) => (
          <tr key={row.period}>
            <td>{periodOf(row)}</td>
            <td>{countOf(row)}</td>
            <td>{tallies[row.period]?.agent}</td>
            <td>{day.format(metric.unit, row.values['share'])}</td>
            {unjudged ? <td>{tallies[row.period]?.unjudged}</td> : null}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Strip({ metric, Stat }: { metric: GroupMetric; Stat: WebKit['Stat'] }) {
  const { lowSample, partial } = metric.singleValue;
  const agents = tallyOf(metric)?.range;
  const notes = [lowSample ? 'low sample' : null, partial ? PARTIAL_LABEL : null].filter(Boolean).join(', ');
  return (
    <div className="strip">
      <Stat label="Agent PRs" value={(agents?.agent ?? 0).toLocaleString('en-US')} notes={notes} />
      <Stat label="Merged PRs judged" value={(agents?.judged ?? 0).toLocaleString('en-US')} notes={notes} />
      {agents?.unjudged ? (
        <Stat label="Not judged" value={agents.unjudged.toLocaleString('en-US')} notes="commit authors unknown" />
      ) : null}
    </div>
  );
}

export function agentShareView({ Stat }: WebKit): ViewDrawer {
  return {
    table: (context) => <Table {...context} />,
    strip: ({ metric }) => <Strip metric={metric} Stat={Stat} />,
    periodFacts: (metric, { period }) => {
      const tallies = tallyOf(metric)?.periods;
      return tallies ? { detail: agentCountText(tallies[period]) as string, valueLabel: 'Share' } : {};
    },
  };
}
