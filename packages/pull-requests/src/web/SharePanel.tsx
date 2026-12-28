import { useState } from 'react';
import type { QueryPeriod, SharePanel } from '@fluxion/insight';
import type { WebKit, WorkingDay } from '@fluxion/insight/web';
import { barsOf, shareText, trendSubjectOf, type ShareBar } from '#src/web/share-panel.ts';

function Bar({ bar, onHover }: { bar: ShareBar; onHover(bar: ShareBar | null): void }) {
  const classes = ['share-bar', bar.lowSample ? 'low' : '', bar.inProgress ? 'in-progress' : ''];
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
      <span className="share-value num">
        {bar.lowSample && bar.n > 0 ? `${shareText(bar.share)}*` : shareText(bar.share)}
      </span>
      <span className="share-stack" style={{ height: `${bar.height}%` }}>
        <span className="rest" style={{ flexGrow: bar.rest }} />
        <span className="part" style={{ flexGrow: bar.part }} />
      </span>
      <span className="share-period muted">{bar.period}</span>
    </li>
  );
}

interface FigureProps {
  panel: SharePanel;
  period: QueryPeriod;
  day: WorkingDay;
  kit: Pick<WebKit, 'trendView'>;
}

function Head({ panel, period, day, kit }: FigureProps) {
  const view = kit.trendView(trendSubjectOf(panel), period, day);
  const { singleValue } = panel;
  return (
    <figcaption className="distribution-head">
      <div>
        <h2>{panel.title}</h2>
        <p className="muted">
          {panel.description} · <b className="num">{shareText(singleValue.values.share)}</b> over the range (
          {singleValue.part} of {singleValue.n} PRs)
        </p>
      </div>
      <div className="share-verdict num" data-tone={view.tone}>
        {view.text}
      </div>
    </figcaption>
  );
}

export function SharePanelFigure(props: FigureProps) {
  const [hovered, setHovered] = useState<ShareBar | null>(null);
  const { title, partLabel, restLabel } = props.panel;
  return (
    <figure className="share-panel" aria-label={title}>
      <Head {...props} />
      <ol className="share-bars">
        {barsOf(props.panel).map((bar) => (
          <Bar key={bar.period} bar={bar} onHover={setHovered} />
        ))}
      </ol>
      <p className="share-tooltip muted" role="status">
        {hovered ? hovered.label : '\u00a0'}
      </p>
      <p className="map-legend muted">
        <span className="swatch part" /> {partLabel} <span className="swatch rest" /> {restLabel} · * fewer than 5 PRs,
        left out of the trend
      </p>
    </figure>
  );
}
