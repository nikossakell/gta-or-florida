/** A unique id for one mini-game run or case, created when it starts: the reward's transaction id. */
export function newRunId(prefix: 'jump' | 'mem' | 'teeth' | 'cpu'): string {
  const c = globalThis.crypto;
  const rand = typeof c?.randomUUID === 'function' ? c.randomUUID() : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 12)}`;
  return `${prefix}:${rand}`;
}
