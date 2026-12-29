import type { GroupAvailability } from '@fluxion/insight';
import type { Landing } from '#src/landing.ts';

const LOCK = '🔒';

function unavailableOf(groups: GroupAvailability[]): GroupAvailability[] {
  return groups.filter((group) => !group.available);
}

function Tab({ group, active, onOpen }: { group: GroupAvailability; active: boolean; onOpen(id: string): void }) {
  return (
    <button
      type="button"
      role="tab"
      className="tab"
      aria-selected={active}
      aria-disabled={group.available ? undefined : true}
      title={group.reason}
      onClick={() => group.available && onOpen(group.id)}
    >
      {group.label}
      {group.available ? null : <small aria-hidden="true">{LOCK}</small>}
    </button>
  );
}

function Note({ group }: { group: GroupAvailability }) {
  return (
    <p className="group-note">
      <span aria-hidden="true">{LOCK}</span>
      <span>
        <strong>{group.label} unavailable:</strong> {group.reason}
      </span>
    </p>
  );
}

export function GroupTabs({
  groups,
  activeGroup,
  onOpen,
}: {
  groups: GroupAvailability[];
  activeGroup: string | null;
  onOpen(id: string): void;
}) {
  if (groups.length < 2) return null;
  return (
    <>
      <nav className="tabs" role="tablist" aria-label="Metric group">
        {groups.map((group) => (
          <Tab key={group.id} group={group} active={activeGroup === group.id} onOpen={onOpen} />
        ))}
      </nav>
      {unavailableOf(groups).map((group) => (
        <Note key={group.id} group={group} />
      ))}
    </>
  );
}

function Choice({ group, onOpen }: { group: GroupAvailability; onOpen(id: string): void }) {
  return (
    <button
      type="button"
      className="choice"
      aria-disabled={group.available ? undefined : true}
      onClick={() => group.available && onOpen(group.id)}
    >
      <h3>
        {group.label}
        {group.available ? null : <span aria-hidden="true"> {LOCK}</span>}
      </h3>
      <span className="muted">{group.description}</span>
      {group.available ? (
        <span className="choice-lazy">Fetches only when opened</span>
      ) : (
        <span className="choice-reason">{group.reason}</span>
      )}
    </button>
  );
}

export function Chooser({ groups, onOpen }: { groups: GroupAvailability[]; onOpen(id: string): void }) {
  return (
    <main className="stage">
      <h2>What do you want to look at?</h2>
      <p className="muted">Nothing has been fetched yet. A group loads only when you open it.</p>
      <div className="chooser">
        {groups.map((group) => (
          <Choice key={group.id} group={group} onOpen={onOpen} />
        ))}
      </div>
    </main>
  );
}

export function NoGroupAvailable({ groups, onRetry }: { groups: GroupAvailability[]; onRetry(): void }) {
  return (
    <main className="stage">
      <h2>No metric group is available</h2>
      <p className="muted">
        Fluxion needs a git repository. Start it inside a repository, or in a folder that contains some.
      </p>
      <ul className="reasons">
        {unavailableOf(groups).map((group) => (
          <li key={group.id}>{group.reason}</li>
        ))}
      </ul>
      <button className="retry" onClick={onRetry}>
        Retry
      </button>
    </main>
  );
}

export function NotLoaded({ group, onLoad, landing }: { group: string; onLoad(): void; landing: Landing }) {
  return (
    <main className="stage">
      <h2>{group} not loaded</h2>
      <p className="muted">Loading was cancelled.</p>
      <button
        ref={(element) => {
          landing.current = element;
        }}
        className="retry"
        onClick={onLoad}
      >
        Load {group.toLowerCase()}
      </button>
    </main>
  );
}
