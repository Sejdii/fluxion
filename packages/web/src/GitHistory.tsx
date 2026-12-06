import type { DashboardMetric, GitDashboard, LinePart } from '@fluxion/core';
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

export function metricOf(git: GitDashboard, part: LinePart): DashboardMetric {
  const id = PARTS.find((candidate) => candidate.part === part)?.id ?? 'linesChanged';
  return { ...git.parts[part], id };
}

export function GitHistory({ git }: { git: GitDashboard }) {
  const [part, setPart] = useState<LinePart>('changed');
  return (
    <div className="git-history">
      <PartButtons part={part} onChoose={setPart} />
      <Detail dashboard={git} metric={metricOf(git, part)} />
    </div>
  );
}
