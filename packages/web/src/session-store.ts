export function createStore<State extends object>(initial: State) {
  let state = initial;
  const listeners = new Set<() => void>();
  return {
    getState: () => state,
    update(change: Partial<State>) {
      state = { ...state, ...change };
      listeners.forEach((listener) => listener());
    },
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };
}

export interface Store<State extends object = object> {
  update(change: Partial<State>): void;
}

export interface Ticket<State extends object = object> {
  signal: AbortSignal;
  isCurrent(): boolean;
  apply(change: Partial<State>): void;
}

export function createTickets<State extends object>(store: Store<State>) {
  let latest = 0;
  let running = new AbortController();
  const drop = () => {
    latest += 1;
    running.abort();
  };
  const next = (): Ticket<State> => {
    drop();
    running = new AbortController();
    const ticket = latest;
    const isCurrent = () => ticket === latest;
    return { signal: running.signal, isCurrent, apply: (change) => void (isCurrent() && store.update(change)) };
  };
  return { next, drop };
}
