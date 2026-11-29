import { beforeEach, describe, expect, it } from 'vitest'
import { createStoryRepository } from '../persistence/storyRepository'
import { MemoryStorage } from '../test/memoryStorage'
import { useReplayStore } from './replayStore'
import { setStoryRepository, useStoryStore } from './storyStore'

const replay = () => useReplayStore.getState()

describe('replayStore', () => {
  beforeEach(() => {
    setStoryRepository(createStoryRepository(new MemoryStorage()))
    replay().stop()
  })

  it('ne démarre pas sans étape', () => {
    replay().start(0)
    expect(replay().active).toBe(false)
  })

  it('navigue dans les bornes puis s’arrête', () => {
    replay().start(3)
    expect(replay()).toMatchObject({ active: true, step: 1 })
    replay().prev()
    expect(replay().step).toBe(1)
    replay().next(3)
    replay().next(3)
    replay().next(3)
    expect(replay().step).toBe(3)
    replay().stop()
    expect(replay()).toMatchObject({ active: false, step: 1 })
  })

  it('s’arrête quand on ouvre une autre story', () => {
    useStoryStore.getState().init()
    replay().start(2)
    useStoryStore.getState().create()
    expect(replay().active).toBe(false)
  })
})
