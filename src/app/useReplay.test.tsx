import { act, renderHook } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vitest'
import { useDiagramStore } from '../store/diagramStore'
import { useReplayStore } from '../store/replayStore'
import { useStoryStore } from '../store/storyStore'
import { useReplay } from './useReplay'

const meta = { id: 's', title: 'Story', createdAt: '', updatedAt: '' }

describe('replay avec début et fin', () => {
  beforeEach(() => {
    useDiagramStore.getState().reset()
    useReplayStore.getState().stop()
    const a = useDiagramStore.getState().addElement('actor', 'person', { x: 0, y: 0 })
    const d = useDiagramStore.getState().addElement('workObject', 'document', { x: 200, y: 0 })
    useDiagramStore.getState().connect(a, d)
  })

  it('ajoute une étape de début et une de fin, et donne la phrase de chaque étape', () => {
    useStoryStore.setState({
      shared: null,
      meta: { ...meta, characteristics: { start: 'Il manque du matériel.', end: 'Livré.' } },
    })
    const { result } = renderHook(() => useReplay())
    expect(result.current.count).toBe(3)
    act(() => useReplayStore.getState().start(3))
    expect(result.current.phase).toBe('start')
    expect(result.current.sentence).toBe('Il manque du matériel.')
    expect(result.current.view?.visibleNodes.size).toBe(0)
    act(() => useReplayStore.getState().next(3))
    expect(result.current).toMatchObject({ phase: 'story', storyStep: 1, storyCount: 1 })
    // Phrase de l'étape : verbe encore vide.
    expect(result.current.sentence).toBe('Personne … Document.')
    act(() => useReplayStore.getState().next(3))
    expect(result.current.phase).toBe('end')
    expect(result.current.view?.visibleNodes.size).toBe(2)
    expect(result.current.view?.currentEdges.size).toBe(0)
  })

  it('reste sur les seules étapes du récit sans phrases', () => {
    useStoryStore.setState({ shared: null, meta })
    const { result } = renderHook(() => useReplay())
    expect(result.current.count).toBe(1)
    expect(result.current.sentence).toBeNull()
  })
})
