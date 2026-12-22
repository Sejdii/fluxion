import type { LocalCacheCoverage, LocalCacheStorage, RepositoryUsage } from '@fluxion/core';
import { useEffect, useState } from 'react';
import { formatBytes } from './format.js';

const COLOURS = ['#8fc4ff', '#3fe0a4', '#c9a2ff', '#ffd36e', '#ff8d5c'];
const AUTO_SAVE_HINT =
  'Saves every ended month fetched while you use Fluxion to ~/.fluxion. Off by default: the files hold logins and commit emails.';

function locationName({ host, owner, name }: RepositoryUsage['repository']): string {
  return `${host}/${owner}/${name}`;
}

const sameText = (one: string, other: string): boolean => one.toLowerCase() === other.toLowerCase();

const colourOf = (index: number): string => COLOURS[index % COLOURS.length]!;

function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

function SpaceBar({ storage }: { storage: LocalCacheStorage }) {
  return (
    <div className="drawer-bar" role="img" aria-label="Space per repository">
      {storage.repositories.map((usage, index) => (
        <span
          key={locationName(usage.repository)}
          title={`${locationName(usage.repository)}: ${formatBytes(usage.bytes)}`}
          style={{ flex: storage.bytes === 0 ? 1 : usage.bytes / storage.bytes, background: colourOf(index) }}
        />
      ))}
    </div>
  );
}

function Legend() {
  return (
    <div className="drawer-legend muted">
      <span className="cache-cell cache-cell-filled" /> saved
      <span className="cache-cell cache-cell-outdated" /> older version
      <span className="cache-cell cache-cell-in-view" /> in this view
      <span className="cache-cell cache-cell-in-progress" /> in progress (never cached)
    </div>
  );
}

function monthsInView(coverage: LocalCacheCoverage | null, usage: RepositoryUsage): string[] | undefined {
  const name = locationName(usage.repository);
  return coverage?.repositories.find(({ repository }) => sameText(repository, name))?.months;
}

function MonthCells({ usage, coverage }: { usage: RepositoryUsage; coverage: LocalCacheCoverage | null }) {
  const inView = monthsInView(coverage, usage);
  return (
    <div className="drawer-months">
      {usage.cachedMonths.map(({ month, bytes, outdated }) => {
        const classes = ['cache-cell', outdated ? 'cache-cell-outdated' : 'cache-cell-filled'];
        if (inView?.includes(month)) classes.push('cache-cell-in-view');
        const what = outdated ? 'saved by an older version' : 'saved';
        return <span key={month} className={classes.join(' ')} title={`${month}: ${what}, ${formatBytes(bytes)}`} />;
      })}
      {inView && coverage?.inProgress ? (
        <span
          className="cache-cell cache-cell-in-progress"
          title={`${coverage.inProgress}: in progress, never cached`}
        />
      ) : null}
    </div>
  );
}

function RepositoryHead({ usage, colour, onDelete }: { usage: RepositoryUsage; colour: string; onDelete(): void }) {
  const name = locationName(usage.repository);
  return (
    <div className="drawer-repository-head">
      <span className="drawer-dot" style={{ background: colour }} />
      <strong>{name}</strong>
      {usage.former ? <span className="badge">former</span> : null}
      {usage.outdatedMonths > 0 ? (
        <span className="badge">{usage.outdatedMonths} saved by an older version</span>
      ) : null}
      <span className="spacer" />
      <span className="muted num">
        {usage.months} mo · {formatBytes(usage.bytes)}
      </span>
      <button type="button" className="link-button" onClick={onDelete} aria-label={`Delete ${name}`}>
        Delete
      </button>
    </div>
  );
}

function RepositorySection({
  usage,
  colour,
  coverage,
  onDelete,
}: {
  usage: RepositoryUsage;
  colour: string;
  coverage: LocalCacheCoverage | null;
  onDelete(): void;
}) {
  const { cachedMonths } = usage;
  return (
    <section className="drawer-repository" aria-label={locationName(usage.repository)}>
      <RepositoryHead usage={usage} colour={colour} onDelete={onDelete} />
      <MonthCells usage={usage} coverage={coverage} />
      <div className="muted num drawer-range">
        {cachedMonths[0]?.month} → {cachedMonths.at(-1)?.month}
      </div>
    </section>
  );
}

function ConfirmDeleteAll({ bytes, onCancel, onConfirm }: { bytes: number; onCancel(): void; onConfirm(): void }) {
  return (
    <div className="drawer-foot">
      <span>Delete all {formatBytes(bytes)}? Migration exports are kept.</span>
      <span className="spacer" />
      <button type="button" className="link-button" onClick={onCancel}>
        Cancel
      </button>
      <button type="button" className="danger" onClick={onConfirm}>
        Delete all
      </button>
    </div>
  );
}

function Footer({ storage, onDeleteAll }: { storage: LocalCacheStorage; onDeleteAll(): void }) {
  const [confirming, setConfirming] = useState(false);
  if (confirming)
    return (
      <ConfirmDeleteAll
        bytes={storage.bytes}
        onCancel={() => setConfirming(false)}
        onConfirm={() => {
          setConfirming(false);
          onDeleteAll();
        }}
      />
    );
  return (
    <div className="drawer-foot">
      <button
        type="button"
        className="link-button"
        disabled={storage.repositories.length === 0}
        onClick={() => setConfirming(true)}
      >
        Delete all…
      </button>
    </div>
  );
}

function Total({ storage }: { storage: LocalCacheStorage }) {
  return (
    <div>
      <div className="label">Local cache · ~/.fluxion</div>
      <div className="drawer-total num">{formatBytes(storage.bytes)}</div>
      <div className="muted num">
        {plural(storage.months, 'month', 'months')} in{' '}
        {plural(storage.repositories.length, 'repository', 'repositories')}
      </div>
    </div>
  );
}

function AutoSave({ on, onChange }: { on: boolean; onChange(on: boolean): void }) {
  return (
    <div className="drawer-auto-save">
      <label className="switch">
        <input type="checkbox" role="switch" checked={on} onChange={(event) => onChange(event.target.checked)} />
        <span className="switch-track" aria-hidden="true" />
        <span>Auto-save months as I browse</span>
      </label>
      <p className="hint">{AUTO_SAVE_HINT}</p>
    </div>
  );
}

type ContentProps = Omit<StorageDrawerProps, 'error' | 'onClose' | 'storage'> & { storage: LocalCacheStorage };

function Repositories({ storage, coverage, onDeleteRepository }: ContentProps) {
  if (storage.repositories.length === 0)
    return <p className="muted">Nothing cached yet. Turn on auto-save or save a range.</p>;
  return storage.repositories.map((usage, index) => (
    <RepositorySection
      key={locationName(usage.repository)}
      usage={usage}
      colour={colourOf(index)}
      coverage={coverage}
      onDelete={() => onDeleteRepository(locationName(usage.repository))}
    />
  ));
}

function Content(props: ContentProps) {
  return (
    <>
      <Total storage={props.storage} />
      <SpaceBar storage={props.storage} />
      <AutoSave on={props.storage.autoSave} onChange={props.onAutoSave} />
      <Legend />
      <Repositories {...props} />
      <Footer storage={props.storage} onDeleteAll={props.onDeleteAll} />
    </>
  );
}

export interface StorageDrawerProps {
  storage: LocalCacheStorage | null;
  coverage: LocalCacheCoverage | null;
  error: string | null;
  onClose(): void;
  onAutoSave(on: boolean): void;
  onDeleteRepository(name: string): void;
  onDeleteAll(): void;
}

export function StorageDrawer({ error, onClose, storage, ...actions }: StorageDrawerProps) {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && onClose();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <>
      <div className="scrim" data-testid="scrim" onClick={onClose} />
      <aside className="drawer" role="dialog" aria-label="Local cache storage">
        <button type="button" className="link-button drawer-close" onClick={onClose} aria-label="Close" autoFocus>
          ✕
        </button>
        {error ? <p className="cache-error">{error}</p> : null}
        {storage ? <Content storage={storage} {...actions} /> : <p className="muted">Loading…</p>}
      </aside>
    </>
  );
}
