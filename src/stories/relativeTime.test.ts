import { describe, expect, it } from 'vitest'
import { relativeTime } from './relativeTime'

const now = new Date('2026-11-29T12:00:00.000Z')

describe('relativeTime', () => {
  it('formate en français', () => {
    expect(relativeTime('2026-11-29T11:59:50.000Z', now)).toBe('à l’instant')
    expect(relativeTime('2026-11-29T11:55:00.000Z', now)).toBe('il y a 5 minutes')
    expect(relativeTime('2026-11-28T12:00:00.000Z', now)).toBe('hier')
  })
})
