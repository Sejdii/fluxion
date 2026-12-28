import type { ProductWeb, ViewContext, ViewDrawer, WebKit } from '@fluxion/insight/web';
import type { CommitShareView } from '@fluxion/git-history';
import type { GroupMetric } from '@fluxion/insight';

const NO_VALUE = '—';

function viewOf({ view }: GroupMetric): CommitShareView {
  return view as CommitShareView;
}

function Table({ metric, day, periodOf }: ViewContext) {
  return (
    <table className="data">
      <thead>
        <tr>
          <th>Period</th>
          <th>Commits</th>
          <th>{metric.presentation.name}</th>
          <th>{viewOf(metric).countLabel}</th>
        </tr>
      </thead>
      <tbody>
        {metric.rows.map((row) => (
          <tr key={row.period}>
            <td>{periodOf(row)}</td>
            <td>{row.n}</td>
            <td>{day.format(metric.unit, row.values['share'])}</td>
            <td>{row.detail ?? NO_VALUE}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function commitShareView({ Stat }: WebKit): ViewDrawer {
  return {
    table: (context) => <Table {...context} />,
    strip: ({ metric }) => (
      <div className="strip">
        <Stat label={viewOf(metric).countLabel} value={metric.singleValue.detail ?? NO_VALUE} notes="" />
      </div>
    ),
    periodFacts: (metric, row) => (row.detail ? { detail: row.detail, valueLabel: viewOf(metric).valueLabel } : {}),
  };
}

export function createGitHistoryWeb(kit: WebKit): ProductWeb {
  return {
    groupId: 'git',
    countHeader: 'Commits',
    countStat: 'Commits',
    partialLabel: 'partial period',
    unitsBesideCount: ['lines', 'lines/day', 'commits/day'],
    unitDecimals: { 'commits/day': 2 },
    views: { commitShare: commitShareView(kit) },
  };
}
