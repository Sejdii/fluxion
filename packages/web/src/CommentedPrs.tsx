import { useState } from 'react';
import type { CommentedPrs, QueryPeriod } from '@fluxion/core';
import { barsOf, shareText, trendSubjectOf, type CommentedBar } from './commented-prs.js';
import { trendViewOf } from './trend.js';
import type { WorkingDay } from './working-day.js';

function Bar({ bar, onHover }: { bar: CommentedBar; onHover(bar: CommentedBar | null): void }) {
  const classes = ['commented-bar', bar.lowSample ? 'low' : '', bar.inProgress ? 'in-progress' : ''];
  return (
    <li
      className={classes.filter(Boolean).join(' ')}
      aria-label={bar.label}
      tabIndex={0}
      onMouseEnter={() => onHover(bar)}
      onMouseLeave={() => onHover(null)}
      onFocus={() => onHover(bar)}
      onBlur={() => onHover(null)}
    >
      <span className="commented-share num">
        {bar.lowSample && bar.n > 0 ? `${shareText(bar.share)}*` : shareText(bar.share)}
      </span>
      <span className="commented-stack" style={{ height: `${bar.height}%` }}>
        <span className="uncommented" style={{ flexGrow: bar.uncommented }} />
        <span className="commented" style={{ flexGrow: bar.commented }} />
      </span>
      <span className="commented-period muted">{bar.period}</span>
    </li>
  );
}

interface FigureProps {
  panel: CommentedPrs;
  period: QueryPeriod;
  day: WorkingDay;
}

function Head({ panel, period, day }: FigureProps) {
  const view = trendViewOf(trendSubjectOf(panel), period, day);
  const { singleValue } = panel;
  return (
    <figcaption className="distribution-head">
      <div>
        <h2>Commented PRs</h2>
        <p className="muted">
          Share of merged PRs with at least one comment or review from a human reviewer ·{' '}
          <b className="num">{shareText(singleValue.values.share)}</b> over the range ({singleValue.commented} of{' '}
          {singleValue.n} PRs)
        </p>
      </div>
      <div className="commented-verdict num" data-tone={view.tone}>
        {view.text}
      </div>
    </figcaption>
  );
}

export function CommentedPrsFigure(props: FigureProps) {
  const [hovered, setHovered] = useState<CommentedBar | null>(null);
  return (
    <figure className="commented-prs" aria-label="Commented PRs">
      <Head {...props} />
      <ol className="commented-bars">
        {barsOf(props.panel).map((bar) => (
          <Bar key={bar.period} bar={bar} onHover={setHovered} />
        ))}
      </ol>
      <p className="commented-tooltip muted" role="status">
        {hovered ? hovered.label : '\u00a0'}
      </p>
      <p className="map-legend muted">
        <span className="swatch commented" /> commented <span className="swatch uncommented" /> not commented · * fewer
        than 5 PRs, left out of the trend
      </p>
    </figure>
  );
}
