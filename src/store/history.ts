export type History<T> = {
  past: T[]
  future: T[]
}

export const HISTORY_LIMIT = 100

export const emptyHistory = <T>(): History<T> => ({ past: [], future: [] })

/** Enregistre `present` comme état précédent ; toute nouvelle action purge le futur. */
export function record<T>(history: History<T>, present: T, limit = HISTORY_LIMIT): History<T> {
  return { past: [...history.past, present].slice(-limit), future: [] }
}

export function undo<T>(
  history: History<T>,
  present: T,
): { history: History<T>; present: T } | null {
  if (history.past.length === 0) return null
  const previous = history.past[history.past.length - 1]
  return {
    present: previous,
    history: { past: history.past.slice(0, -1), future: [present, ...history.future] },
  }
}

export function redo<T>(
  history: History<T>,
  present: T,
): { history: History<T>; present: T } | null {
  if (history.future.length === 0) return null
  const [next, ...future] = history.future
  return { present: next, history: { past: [...history.past, present], future } }
}
