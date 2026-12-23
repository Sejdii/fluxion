import type { DashboardProgress } from '@fluxion/core';
import { useEffect, useState, type CSSProperties } from 'react';

export const SKELETON_DELAY_MS = 150;
const MESSAGE_INTERVAL_MS = 1800;
const GIT_MESSAGES = ['Reading git history…', 'Adding up lines…', 'Building charts…'];

export interface LoadingFacts {
  git: boolean;
  chartCount: number | undefined;
}

function messagesFor(pullRequestCount: number | null, { git, chartCount }: LoadingFacts): string[] {
  if (git) return GIT_MESSAGES;
  const fetching =
    pullRequestCount === null
      ? 'Fetching pull requests…'
      : `Fetching ${pullRequestCount.toLocaleString('en-US')} merged pull requests…`;
  const loading = chartCount === undefined ? 'Loading metrics…' : `Loading all ${chartCount} metrics…`;
  return [loading, fetching, 'Computing medians…', 'Building charts…'];
}
const THREE = [0, 1, 2];
const LAYER_STYLE = { '--delay': `${SKELETON_DELAY_MS}ms` } as CSSProperties;

function useCyclingMessage(pullRequestCount: number | null, facts: LoadingFacts): string {
  const messages = messagesFor(pullRequestCount, facts);
  const [index, setIndex] = useState(0);
  useEffect(() => {
    const timer = setInterval(() => setIndex((current) => (current + 1) % messages.length), MESSAGE_INTERVAL_MS);
    return () => clearInterval(timer);
  }, []);
  return messages[index] ?? '';
}

export function RailSkeleton({ count }: { count: number }) {
  const slots = Array.from({ length: count }, (_, slot) => slot);
  return (
    <div className="metric-list loading-layer" style={LAYER_STYLE} aria-hidden="true">
      {slots.map((slot) => (
        <div key={slot} className="card skel" data-testid="metric-placeholder">
          <span className="sk t sk-name" />
          <span className="sk sk-value" />
          <span className="sk t sk-change" />
        </div>
      ))}
    </div>
  );
}

function StatusLine({ pullRequestCount, facts }: { pullRequestCount: number | null; facts: LoadingFacts }) {
  const message = useCyclingMessage(pullRequestCount, facts);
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
  facts,
  progress,
  onCancel,
}: {
  pullRequestCount: number | null;
  facts: LoadingFacts;
  progress: DashboardProgress | null;
  onCancel(): void;
}) {
  return (
    <main className="stage" aria-busy="true">
      <div className="progress-bar loading-layer" style={LAYER_STYLE} aria-hidden="true" />
      <div className="loading-layer stage-skeleton" style={LAYER_STYLE} data-testid="loading-layer">
        <StatusLine pullRequestCount={pullRequestCount} facts={facts} />
        {progress ? <JobProgress progress={progress} onCancel={onCancel} /> : null}
        <StageSkeleton />
      </div>
    </main>
  );
}
