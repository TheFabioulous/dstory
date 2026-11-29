import { describe, expect, it } from 'vitest'
import { emptyHistory, record, redo, undo } from './history'

describe('history', () => {
  it('annule puis rétablit', () => {
    const history = record(emptyHistory<number>(), 1)
    const undone = undo(history, 2)
    expect(undone).toEqual({ present: 1, history: { past: [], future: [2] } })
    const redone = redo(undone!.history, undone!.present)
    expect(redone).toEqual({ present: 2, history: { past: [1], future: [] } })
  })

  it('renvoie null quand il n’y a rien à annuler ou rétablir', () => {
    expect(undo(emptyHistory<number>(), 1)).toBeNull()
    expect(redo(emptyHistory<number>(), 1)).toBeNull()
  })

  it('purge le futur lors d’une nouvelle action', () => {
    const undone = undo(record(emptyHistory<number>(), 1), 2)!
    expect(record(undone.history, undone.present).future).toEqual([])
  })

  it('respecte la limite', () => {
    let history = emptyHistory<number>()
    for (let i = 0; i < 5; i++) history = record(history, i, 3)
    expect(history.past).toEqual([2, 3, 4])
  })
})
