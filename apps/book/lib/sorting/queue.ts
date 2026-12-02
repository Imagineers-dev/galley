// One sorting change at a time on this server: arriving, filing, leaving for the editor and moving each read where a
// meeting stands and then write, so two at once (the agent and the editor filing the same meeting, a live event and
// catching up) could place one meeting twice. Each waits for the one before it.
let tail: Promise<unknown> = Promise.resolve();

/** Runs `task` after every sorting change started before it. */
export function serially<T>(task: () => Promise<T>): Promise<T> {
  const turn = tail.then(task, task);
  tail = turn.catch(() => undefined);
  return turn;
}
