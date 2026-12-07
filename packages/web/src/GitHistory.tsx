import type { DashboardMetric, DashboardSummary, GitDashboard, LinePart } from '@fluxion/core';
import { useState } from 'react';
import { Detail } from './Detail.js';

const PARTS: { part: LinePart; label: string; id: string }[] = [
  { part: 'changed', label: 'Changed', id: 'linesChanged' },
  { part: 'added', label: 'Added', id: 'linesAdded' },
  { part: 'deleted', label: 'Deleted', id: 'linesDeleted' },
];

function PartButtons({ part, onChoose }: { part: LinePart; onChoose(part: LinePart): void }) {
  return (
    <div className="tools line-parts" role="group" aria-label="Lines">
      {PARTS.map((candidate) => (
        <button
          key={candidate.part}
          type="button"
          aria-pressed={candidate.part === part}
          onClick={() => onChoose(candidate.part)}
        >
          {candidate.label}
        </button>
      ))}
    </div>
  );
}

export type LineStatistic = 'total' | 'perDay';

const STATISTICS: { statistic: LineStatistic; label: string }[] = [
  { statistic: 'total', label: 'Total' },
  { statistic: 'perDay', label: 'Per day' },
];

function StatisticButtons({
  statistic,
  onChoose,
}: {
  statistic: LineStatistic;
  onChoose(statistic: LineStatistic): void;
}) {
  return (
    <div className="tools line-statistics" role="group" aria-label="Statistic">
      {STATISTICS.map((candidate) => (
        <button
          key={candidate.statistic}
          type="button"
          aria-pressed={candidate.statistic === statistic}
          onClick={() => onChoose(candidate.statistic)}
        >
          {candidate.label}
        </button>
      ))}
    </div>
  );
}

function asTotal<Summary extends DashboardSummary>(summary: Summary): Summary {
  return { ...summary, values: { total: summary.values['perDay'] ?? null } };
}

export function metricOf(git: GitDashboard, part: LinePart, statistic: LineStatistic = 'total'): DashboardMetric {
  const id = PARTS.find((candidate) => candidate.part === part)?.id ?? 'linesChanged';
  if (statistic === 'total') return { ...git.parts[part], id };
  const { rows, singleValue, trend, unit } = git.parts[part].perDay;
  return {
    id: `${id}PerDay`,
    unit,
    rows: rows.map(asTotal),
    singleValue: asTotal(singleValue),
    trend,
  };
}

function NoRateNote({ metric }: { metric: DashboardMetric }) {
  if (metric.singleValue.noCountedDays)
    return (
      <p className="muted" role="note">
        No working days in this range, so there is no daily rate
      </p>
    );
  if (!metric.rows.some((row) => row.noCountedDays)) return null;
  return (
    <p className="muted" role="note">
      Periods shown as a gap have no working days, so they have no daily rate
    </p>
  );
}

function ShallowNotes({ notes }: { notes: GitDashboard['shallowNotes'] }) {
  if (notes.length === 0) return null;
  return (
    <div className="notice notice-warning" role="note" aria-label="Shallow clones">
      {notes.map((note) => (
        <p key={note.repository}>{note.text}</p>
      ))}
    </div>
  );
}

export function GitHistory({ git }: { git: GitDashboard }) {
  const [part, setPart] = useState<LinePart>('changed');
  const [statistic, setStatistic] = useState<LineStatistic>('total');
  const metric = metricOf(git, part, statistic);
  return (
    <div className="git-history">
      <ShallowNotes notes={git.shallowNotes} />
      <PartButtons part={part} onChoose={setPart} />
      <StatisticButtons statistic={statistic} onChoose={setStatistic} />
      <NoRateNote metric={metric} />
      <Detail dashboard={git} metric={metric} />
    </div>
  );
}
