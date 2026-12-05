import type { DashboardProgress } from '@fluxion/core';
import { useEffect, useState, type CSSProperties } from 'react';

export const SKELETON_DELAY_MS = 150;
const MESSAGE_INTERVAL_MS = 1800;
function messagesFor(pullRequestCount: number | null): string[] {
  const fetching =
    pullRequestCount === null
      ? 'Fetching pull requests…'
      : `Fetching ${pullRequestCount.toLocaleString('en-US')} merged pull requests…`;
  return ['Loading all six metrics…', fetching, 'Computing medians…', 'Building charts…'];
}
const SIX = [0, 1, 2, 3, 4, 5];
const THREE = [0, 1, 2];
const LAYER_STYLE = { '--delay': `${SKELETON_DELAY_MS}ms` } as CSSProperties;

function useCyclingMessage(pullRequestCount: number | null): string {
  const messages = messagesFor(pullRequestCount);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((current) => (current + 1) % messages.length), MESSAGE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, []);
  return messages[index] ?? '';
}

export function RailSkeleton() {
  return (
    <div className="metric-list loading-layer" style={LAYER_STYLE} aria-hidden="true">
      {SIX.map((slot) => (
        <div key={slot} className="card skel">
          <span className="sk t sk-name" />
          <span className="sk sk-value" />
          <span className="sk t sk-change" />
        </div>
      ))}
    </div>
  );
}

function StatusLine({ pullRequestCount }: { pullRequestCount: number | null }) {
  const message = useCyclingMessage(pullRequestCount);
  return (
    <div className="loading-status" role="status" aria-live="polite">
      <span className="pulse" aria-hidden="true" />
      <span key={message} className="msg">
        {message}
      </span>
    </div>
  );
}

function JobProgress({
  progress: { fetchedMonths, totalMonths },
  onCancel,
}: {
  progress: DashboardProgress;
  onCancel(): void;
}) {
  const label = `${fetchedMonths} of ${totalMonths} months fetched`;
  return (
    <div className="job-progress">
      <progress value={fetchedMonths} max={totalMonths} aria-label={label} />
      <span>{label}</span>
      <button className="cancel" onClick={onCancel}>
        Cancel
      </button>
    </div>
  );
}

function StageSkeleton() {
  return (
    <div className="skeleton-body" aria-hidden="true">
      <div className="hero">
        <span className="sk sk-title" />
        <span className="sk sk-big" />
      </div>
      <div className="plot skel" />
      <div className="strip">
        {THREE.map((slot) => (
          <span key={slot} className="sk sk-stat" />
        ))}
      </div>
    </div>
  );
}

export function DetailSkeleton({
  pullRequestCount,
  progress,
  onCancel,
}: {
  pullRequestCount: number | null;
  progress: DashboardProgress | null;
  onCancel(): void;
}) {
  return (
    <main className="stage" aria-busy="true">
      <div className="progress-bar loading-layer" style={LAYER_STYLE} aria-hidden="true" />
      <div className="loading-layer stage-skeleton" style={LAYER_STYLE} data-testid="loading-layer">
        <StatusLine pullRequestCount={pullRequestCount} />
        {progress ? <JobProgress progress={progress} onCancel={onCancel} /> : null}
        <StageSkeleton />
      </div>
    </main>
  );
}
